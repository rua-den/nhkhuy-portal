'use strict';
const fs=require('node:fs/promises');
const {constants}=require('node:fs');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {pipeline}=require('node:stream/promises');
const CHAPTER=/^CH(?:00[1-9]|0[1-9][0-9]|1[0-9][0-9]|20[0-9]|21[0-2])$/;
const LIMIT=80*1024*1024, CHUNK=2*1024*1024, MAX_PARTIAL=4;
const writes=new Set();
async function locked(root,fn){
 const key=path.resolve(root);
 if(writes.has(key))throw fail(409,'Đang nạp clip khác. Thử lại.');
 writes.add(key);try{return await fn();}finally{writes.delete(key);}
}
const fail=(status,message)=>Object.assign(new Error(message),{status});
const clipPath=(root,id)=>path.join(root,'clips',id+'.mp4');
async function openClip(root,id){
 if(!CHAPTER.test(id))return null;
 try{return await fs.open(clipPath(root,id),constants.O_RDONLY|constants.O_NOFOLLOW);}
 catch(error){if(['ENOENT','ENOTDIR','ELOOP'].includes(error.code))return null;throw error;}
}
async function listClips(root){
 try{
  const entries=await fs.readdir(path.join(root,'clips'),{withFileTypes:true});
  return entries.filter(e=>e.isFile()&&e.name.endsWith('.mp4')&&CHAPTER.test(e.name.slice(0,-4)))
   .map(e=>e.name.slice(0,-4)).sort();
 }catch(error){if(error.code==='ENOENT')return [];throw error;}
}
async function checkContainer(file,size){
 // Validate the common ISO BMFF layout without decoding private media on the server.
 let offset=0,boxes=0; const header=Buffer.alloc(16),seen=new Set();
 while(offset<size&&boxes++<10000){
  const {bytesRead}=await file.read(header,0,Math.min(16,size-offset),offset);
  if(bytesRead<8)break;
  let length=header.readUInt32BE(0),minimum=8;
  const type=header.toString('latin1',4,8);
  if(length===1){if(bytesRead<16)break;length=Number(header.readBigUInt64BE(8));minimum=16;}
  if(length===0)length=size-offset;
  if(length<minimum||length>size-offset||(!offset&&(type!=='ftyp'||length<minimum+8)))break;
  if(length>minimum)seen.add(type);
  offset+=length;
 }
 return offset===size&&['ftyp','moov','mdat'].every(type=>seen.has(type));
}
async function putClip(req,root,id){return locked(root,()=>putFullClip(req,root,id));}
async function putFullClip(req,root,id){
 if(!CHAPTER.test(id))throw fail(404,'Không tìm thấy chương.');
 if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='video/mp4')throw fail(415,'Chọn một tệp MP4.');
 const rawLength=req.headers['content-length'];
 const size=Number(rawLength);
 if(!rawLength||!Number.isSafeInteger(size)||size<1)throw fail(411,'Không xác định được dung lượng clip.');
 if(size>LIMIT)throw fail(413,'Clip vượt giới hạn 80 MiB.');
 const dest=clipPath(root,id), dir=path.dirname(dest);
 await fs.mkdir(dir,{recursive:true,mode:0o700});
 const tmp=path.join(dir,'.upload-'+randomUUID());
 let file,bytes=0;
 try{
  file=await fs.open(tmp,'wx+',0o600);
  for await(const chunk of req){bytes+=chunk.length;if(bytes>size)throw fail(413,'Clip vượt kích thước đã khai báo.');await file.writeFile(chunk);}
  if(bytes!==size||!await checkContainer(file,bytes))throw fail(400,'Tệp này không phải MP4 hoàn chỉnh.');
  await file.sync();await file.close();file=null;
  await fs.rename(tmp,dest);
 }finally{
  if(file)await file.close();
  await fs.rm(tmp,{force:true});
 }
 return {chapter:id,bytes,page:'/bangtan-clips.html#'+id};
}
// Bulk upload never overwrites a published chapter. Each request is bounded;
// partial data is private, durable, and never served by the media route.
function resumePaths(root,id){
 if(!CHAPTER.test(id))throw fail(404,'Không tìm thấy chương.');
 const dir=path.join(root,'clips','.partial');
 return {dir,meta:path.join(dir,id+'.json'),part:path.join(dir,id+'.part')};
}
async function published(root,id){
 const f=await openClip(root,id);
 if(!f)return false;
 try{return (await f.stat()).isFile();}finally{await f.close();}
}
async function readMeta(p){
 try{
  const f=await fs.open(p.meta,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{
   const st=await f.stat();if(!st.isFile()||st.size>1024)throw fail(409,'Dữ liệu nạp tạm không hợp lệ.');
   return JSON.parse(await f.readFile('utf8'));
  }finally{await f.close();}
 }catch(e){if(e.code==='ENOENT')return null;throw e;}
}
function identity(size,sha256){
 if(!Number.isSafeInteger(size)||size<1)throw fail(400,'Kích thước clip không hợp lệ.');
 if(size>LIMIT)throw fail(413,'Clip vượt giới hạn 80 MiB.');
 if(typeof sha256!=='string'||! /^[a-f0-9]{64}$/.test(sha256))throw fail(400,'SHA-256 không hợp lệ.');
}
async function offsetOf(p){
 try{
  const f=await fs.open(p.part,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{const st=await f.stat();if(!st.isFile())throw fail(409,'Dữ liệu nạp tạm không hợp lệ.');return st.size;}
  finally{await f.close();}
 }catch(e){if(e.code==='ENOENT')return 0;throw e;}
}
async function available(dir,remaining){
 const st=await fs.statfs(dir,{bigint:true});
 if(st.bavail*st.bsize<BigInt(remaining)+32n*1024n*1024n)throw fail(507,'Kho lưu trữ không đủ dung lượng. Giữ nguyên dữ liệu đã nạp.');
}
async function clearPartial(p){await fs.rm(p.part,{force:true});await fs.rm(p.meta,{force:true});}
async function finishIfComplete(root,id,p,m,offset){
 if(offset!==m.size)return {chapter:id,state:'partial',offset,size:m.size,chunkSize:CHUNK};
 const file=await fs.open(p.part,constants.O_RDONLY|constants.O_NOFOLLOW);
 let valid=false;
 try{
  const hash=createHash('sha256');
  for await(const chunk of file.createReadStream({autoClose:false}))hash.update(chunk);
  valid=hash.digest('hex')===m.sha256&&await checkContainer(file,m.size);
 }finally{await file.close();}
 if(!valid){await clearPartial(p);throw fail(400,'SHA-256 hoặc cấu trúc MP4 không khớp. Nạp lại chương này.');}
 // Exclusive publication: never replace an existing file, even if a second
 // server process or legacy upload publishes it after the initial check.
 try{await fs.link(p.part,clipPath(root,id));}
 catch(e){if(e.code==='EEXIST'){await clearPartial(p);return {chapter:id,state:'existing'};}throw e;}
 await clearPartial(p);
 return {chapter:id,state:'complete',bytes:m.size,sha256:m.sha256,page:'/bangtan-clips.html#'+id};
}
async function resumeClip(root,id,input){
 return locked(root,async()=>{
  const p=resumePaths(root,id);
  if(await published(root,id)){await clearPartial(p);return {chapter:id,state:'existing'};}
  const {size,sha256}=input;identity(size,sha256);
  await fs.mkdir(p.dir,{recursive:true,mode:0o700});
  let m=await readMeta(p);
  if(m&&(m.size!==size||m.sha256!==sha256)){
   if(input.restart!==true)throw fail(409,'Chương này có tệp nạp dở khác. Chọn đúng tệp hoặc dùng bắt đầu lại.');
   await clearPartial(p);m=null;
  }
  if(!m){
   const entries=await fs.readdir(p.dir,{withFileTypes:true});
   if(entries.filter(e=>e.isFile()&&/^CH[0-9]{3}\.json$/.test(e.name)).length>=MAX_PARTIAL)
    throw fail(409,'Đã có quá nhiều chương nạp dở. Hoàn tất hoặc bắt đầu lại một chương đang nạp.');
   await available(p.dir,size);
   await fs.rm(p.part,{force:true});
   // Sidecar is published atomically before any bytes exist.
   const tmp=path.join(p.dir,'.meta-'+randomUUID());
   try{await fs.writeFile(tmp,JSON.stringify({size,sha256}),{flag:'wx',mode:0o600});await fs.rename(tmp,p.meta);}
   finally{await fs.rm(tmp,{force:true});}
   m={size,sha256};
  }
  const offset=await offsetOf(p);
  if(offset>size){
   if(input.restart!==true)throw fail(409,'Dữ liệu nạp tạm vượt dung lượng. Bắt đầu lại chương này.');
   await fs.rm(p.part,{force:true});await available(p.dir,size);
   return finishIfComplete(root,id,p,m,0);
  }
  await available(p.dir,size-offset);
  return finishIfComplete(root,id,p,m,offset);
 });
}
async function appendClip(req,root,id){
 return locked(root,async()=>{
  const p=resumePaths(root,id);
  if(await published(root,id)){await clearPartial(p);return {chapter:id,state:'existing'};}
  if(req.headers['content-type']!=='application/octet-stream')throw fail(415,'Chọn kiểu dữ liệu nạp theo phần.');
  const n=Number(req.headers['content-length']),offset=Number(req.headers['upload-offset']);
  if(!req.headers['content-length']||!Number.isSafeInteger(n)||n<1)throw fail(411,'Thiếu kích thước phần.');
  if(n>CHUNK)throw fail(413,'Mỗi phần tối đa 2 MiB.');
  if(req.headers['upload-offset']===undefined||!Number.isSafeInteger(offset)||offset<0)throw fail(400,'Vị trí nạp không hợp lệ.');
  const m=await readMeta(p);
  if(!m||req.headers['upload-sha256']!==m.sha256)throw fail(409,'Phiên nạp không khớp. Đồng bộ lại.');
  identity(m.size,m.sha256);
  const current=await offsetOf(p);
  if(current!==offset||n>m.size-current)throw fail(409,'Vị trí nạp đã thay đổi. Đồng bộ lại.');
  await available(p.dir,m.size-current);
  // Do not append a truncated request. Only one bounded chunk lives in memory.
  const chunks=[];let received=0;
  for await(const chunk of req){received+=chunk.length;if(received>n)throw fail(400,'Phần nạp vượt kích thước.');chunks.push(chunk);}
  if(received!==n)throw fail(400,'Phần nạp chưa đủ dữ liệu.');
  const file=await fs.open(p.part,constants.O_WRONLY|constants.O_CREAT|constants.O_APPEND|constants.O_NOFOLLOW,0o600);
  try{await file.writeFile(Buffer.concat(chunks,received));await file.sync();}
  finally{await file.close();}
  return finishIfComplete(root,id,p,m,current+received);
 });
}
async function cancelClip(root,id){
 return locked(root,async()=>{const p=resumePaths(root,id);await clearPartial(p);return {chapter:id,state:'cancelled'};});
}
async function clipStorage(root){
 // The data root is created by the database bootstrap; no storage probe is
 // exposed outside authenticated owner APIs.
 const st=await fs.statfs(root,{bigint:true}).catch(e=>{
  if(e.code!=='ENOENT')throw e;return fs.statfs(path.dirname(root),{bigint:true});
 });
 const free=st.bavail*st.bsize;
 return {availableBytes:Number(free>BigInt(Number.MAX_SAFE_INTEGER)?BigInt(Number.MAX_SAFE_INTEGER):free),reserveBytes:32*1024*1024,maxPartial:MAX_PARTIAL,chunkSize:CHUNK,maxClipBytes:LIMIT};
}
function byteRange(value,size){
 const match=typeof value==='string'&&/^bytes=(\d*)-(\d*)$/.exec(value);
 if(!match||!size||!(match[1]||match[2]))return null;
 const first=match[1]?Number(match[1]):null,last=match[2]?Number(match[2]):null;
 if([first,last].some(n=>n!==null&&!Number.isSafeInteger(n)))return null;
 if(first===null)return last>0?[Math.max(0,size-last),size-1]:null;
 if(first>=size||(last!==null&&last<first))return null;
 return [first,Math.min(last??size-1,size-1)];
}
async function serveClip(req,res,root,id,send,headers){
 const file=await openClip(root,id);
 const missing=()=>send(res,404,'Chưa có clip cho chương này.','text/plain; charset=utf-8',headers);
 if(!file)return missing();
 try{
  const stat=await file.stat(),size=stat.size;
  if(!stat.isFile()||!size)return missing();
  const useRange=req.headers.range!==undefined&&req.headers['if-range']===undefined;
  const range=useRange?byteRange(req.headers.range,size):null;
  if(useRange&&!range){res.writeHead(416,{...headers,'accept-ranges':'bytes','content-range':'bytes */'+size,'content-length':'0'});return res.end();}
  const [start,end]=range??[0,size-1];
  res.writeHead(range?206:200,{...headers,'accept-ranges':'bytes','content-type':'video/mp4','content-length':String(end-start+1),
   'cross-origin-resource-policy':'same-origin','x-content-type-options':'nosniff',...(range?{'content-range':'bytes '+start+'-'+end+'/'+size}:{})});
  if(req.method==='HEAD')return res.end();
  await pipeline(file.createReadStream({start,end,autoClose:false}),res);
 }finally{await file.close();}
}
module.exports={CHAPTER,LIMIT,CHUNK,putClip,listClips,serveClip,byteRange,resumeClip,appendClip,cancelClip,clipStorage};

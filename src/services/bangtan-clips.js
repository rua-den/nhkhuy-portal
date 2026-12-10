'use strict';
const fs=require('node:fs/promises');
const {constants}=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {pipeline}=require('node:stream/promises');
const CHAPTER=/^CH(?:00[1-9]|0[1-9][0-9]|1[0-9][0-9]|20[0-9]|21[0-2])$/;
const LIMIT=80*1024*1024;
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
async function putClip(req,root,id){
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
module.exports={CHAPTER,LIMIT,putClip,listClips,serveClip,byteRange};

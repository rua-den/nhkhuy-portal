'use strict';
const {createHash,randomUUID}=require('node:crypto');
const fs=require('node:fs/promises'),path=require('node:path');
const {gunzipSync}=require('node:zlib');
const COMPRESSED_MAX_MIB=120;
const COMPRESSED_MAX=COMPRESSED_MAX_MIB*1024*1024, RAW_MAX=200*1024*1024, FILE_MAX=3*1024*1024;
const ASSETS={
 'assets/reader.js':'c4f939db4dc625076bce9beaec7499d4f00230b366dfd52dabe3f3d42dde7201',
 'assets/style.css':'f9ee09f807197a7bdad748ead7f02d6d2d1252c5d8261be51c6e780b026d5a3f'
};
let busy=false;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const chapter=i=>'CH'+String(i).padStart(3,'0');
const onlyText=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
function validate(pack){
 const n=pack?.through;
 if(pack?.kind!=='bangtan-preview-v1'||!Number.isInteger(n)||n<1||n>212||!pack.files||Array.isArray(pack.files)||typeof pack.files!=='object')throw fail(400,'Gói truyện không hợp lệ.');
 const expected=['index.html',...Object.keys(ASSETS)];
 if(Object.hasOwn(pack.files,'assets/cover.png'))expected.push('assets/cover.png');
 for(let i=1;i<=n;i++){
  const ch=chapter(i);
  expected.push('chapters/'+ch+'.html','source/'+ch+'.md','art/'+ch+'.svg',...Array.from({length:10},(_,j)=>'art/'+ch+'/'+ch+'-'+String(j+1).padStart(2,'0')+'.webp'));
 }
 if(Object.keys(pack.files).length!==expected.length)throw fail(400,'Gói không có đúng số tệp.');
 const files=new Map();
 for(const name of expected){
  const raw=Object.hasOwn(pack.files,name)&&pack.files[name];
  if(typeof raw!=='string'||!raw||raw.length>Math.ceil(FILE_MAX/3)*4||raw.length%4!==0||/[^A-Za-z0-9+/=]/.test(raw))throw fail(400,'Thiếu hoặc sai định dạng tệp.');
  const bytes=Buffer.from(raw,'base64');
  if(!bytes.length||bytes.length>FILE_MAX||bytes.toString('base64')!==raw)throw fail(400,'Tệp không hợp lệ.');
  if(name in ASSETS && createHash('sha256').update(bytes).digest('hex')!==ASSETS[name])throw fail(400,'Không đúng bản tài nguyên của trình đọc.');
  if(name==='assets/cover.png'&&(bytes.length<24||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'))throw fail(400,'Ảnh bìa PNG không hợp lệ.');
  if(name.endsWith('.webp')&&(bytes.length<12||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)!==bytes.length-8))throw fail(400,'Ảnh WebP không hợp lệ.');
  if(name.startsWith('chapters/')){
   const frames=[...onlyText(bytes).matchAll(/data-keyframe="(\d+)"/g)].map(x=>Number(x[1]));
   if(frames.length!==10||frames.some((v,j)=>v!==j+1))throw fail(400,'Chương chưa đủ 10 tranh theo thứ tự.');
  }
  files.set(name,bytes);
 }
 return {n,files};
}
async function importBangtan(req,root,sha256=null){
 if(busy)throw fail(409,'Một gói đang được nạp.');
 if(req.headers['content-type']!=='application/gzip')throw fail(415,'Chọn tệp gói .gz.');
 const declared=Number(req.headers['content-length']);
 if(!Number.isSafeInteger(declared)||declared<=0)throw fail(413,'Không xác định được kích thước gói nạp.');
 if(declared>COMPRESSED_MAX)throw fail(413,"Gói nạp vượt giới hạn "+COMPRESSED_MAX_MIB+" MiB.");
 busy=true;
 let stage=null,link=null;
 try{
  const chunks=[];let total=0;
  for await(const data of req){
   total+=data.length;if(total>declared||total>COMPRESSED_MAX)throw fail(413,'Gói nạp vượt giới hạn.');
   chunks.push(data);
  }
  if(total!==declared)throw fail(400,'Gói nạp chưa đủ dữ liệu.');
  let checked;
  try{checked=validate(JSON.parse(onlyText(gunzipSync(Buffer.concat(chunks,total),{maxOutputLength:RAW_MAX}))))}
  catch(error){if(error.status)throw error;throw fail(400,'Không đọc được gói truyện.');}
  await fs.mkdir(root,{recursive:true,mode:0o700});
  const live=path.join(root,'current');
  let current=null;
  try{
   if(!(await fs.lstat(live)).isSymbolicLink())throw fail(409,'Bản hiện tại không dùng đường dẫn xuất bản.');
   current=await fs.readlink(live);
   const previous=JSON.parse(await fs.readFile(path.join(live,'.import.json'),'utf8')).through;
   if(checked.n<previous)throw fail(409,'Không thể thay bằng gói có ít chương hơn.');
  }catch(error){if(error.code!=='ENOENT')throw error;}
  stage=await fs.mkdtemp(path.join(root,'snapshot-'));
  for(const [name,bytes] of checked.files){
   const file=path.join(stage,name);
   await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
   await fs.writeFile(file,bytes,{flag:'wx',mode:0o600});
  }
  await fs.writeFile(path.join(stage,'.import.json'),JSON.stringify({through:checked.n,...(sha256?{sha256}:{})}),{flag:'wx',mode:0o600});
  link=path.join(root,'.current-'+randomUUID());
  await fs.symlink(path.basename(stage),link,'dir');
  await fs.rename(link,live);
  const keep=new Set([path.basename(stage),current]);
  stage=null;link=null;
  for(const e of await fs.readdir(root,{withFileTypes:true}).catch(()=>[])){
   if(e.isDirectory()&&/^snapshot-[\w-]+$/.test(e.name)&&!keep.has(e.name))await fs.rm(path.join(root,e.name),{recursive:true,force:true}).catch(()=>{});
  }
  return {chapters:checked.n,images:checked.n*10};
 }finally{
  try{if(link)await fs.rm(link,{force:true});if(stage)await fs.rm(stage,{recursive:true,force:true});}finally{busy=false;}
 }
}
// Bounded, owner-authenticated transport for the same atomic importer.
// One partial archive at a time; the live snapshot is never served from it.
const CHUNK=2*1024*1024;
const {createReadStream}=require('node:fs');
const {constants}=require('node:fs');
let transferBusy=false;
async function transfer(fn){
 if(transferBusy)throw fail(409,'Đang nạp phần khác. Thử lại.');
 transferBusy=true;try{return await fn();}finally{transferBusy=false;}
}
function transferPaths(root){
 const dir=path.join(root,'.novel-partial');
 return {dir,meta:path.join(dir,'upload.json'),part:path.join(dir,'upload.part')};
}
function identity(size,sha256){
 if(!Number.isSafeInteger(size)||size<1||size>COMPRESSED_MAX)throw fail(413,'Gói nạp vượt giới hạn hoặc kích thước không hợp lệ.');
 if(typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))throw fail(400,'SHA-256 không hợp lệ.');
}
async function metadata(p){
 try{const f=await fs.open(p.meta,constants.O_RDONLY|constants.O_NOFOLLOW);try{
  const st=await f.stat();if(!st.isFile()||st.size>1024)throw fail(409,'Dữ liệu nạp tạm không hợp lệ.');
  return JSON.parse(await f.readFile('utf8'));
 }finally{await f.close();}}catch(e){if(e.code==='ENOENT')return null;throw e;}
}
async function offsetOf(p){
 try{const f=await fs.open(p.part,constants.O_RDONLY|constants.O_NOFOLLOW);try{const st=await f.stat();if(!st.isFile())throw fail(409,'Dữ liệu nạp tạm không hợp lệ.');return st.size;}finally{await f.close();}}catch(e){if(e.code==='ENOENT')return 0;throw e;}
}
async function clear(p){await fs.rm(p.part,{force:true});await fs.rm(p.meta,{force:true});}
async function space(p,remaining){
 const st=await fs.statfs(p.dir,{bigint:true});
 if(st.bavail*st.bsize<BigInt(remaining)+BigInt(RAW_MAX+32*1024*1024))throw fail(507,'Kho không đủ dung lượng để nạp và xuất bản an toàn.');
}
async function receipt(root,hash){
 if(typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash))return null;
 try{const r=JSON.parse(await fs.readFile(path.join(root,'current','.import.json'),'utf8'));
  if(r.sha256===hash)return {state:'complete',chapters:r.through,images:r.through*10,sha256:hash};
 }catch(e){if(e.code!=='ENOENT')throw e;}return null;
}
async function finish(root,p,m,offset){
 if(offset!==m.size)return {state:'partial',offset,size:m.size,chunkSize:CHUNK};
 const f=await fs.open(p.part,constants.O_RDONLY|constants.O_NOFOLLOW);let digest;
 try{const hash=createHash('sha256');for await(const chunk of f.createReadStream({autoClose:false}))hash.update(chunk);digest=hash.digest('hex');}finally{await f.close();}
 if(digest!==m.sha256){await clear(p);throw fail(400,'SHA-256 không khớp. Nạp lại gói.');}
 try{
  const stream=createReadStream(p.part,{flags:constants.O_RDONLY|constants.O_NOFOLLOW});
  stream.headers={'content-type':'application/gzip','content-length':String(m.size)};
  const result=await importBangtan(stream,root,m.sha256);
  await clear(p);return {state:'complete',...result,sha256:m.sha256};
 }catch(e){if(e.status===400||e.status===413)await clear(p);throw e;}
}
async function resumeNovel(root,input){
 return transfer(async()=>{
  const {size,sha256}=input;identity(size,sha256);const p=transferPaths(root);
  const done=await receipt(root,sha256);if(done){const m=await metadata(p);if(m?.sha256===sha256)await clear(p);return done;}
  await fs.mkdir(p.dir,{recursive:true,mode:0o700});let m=await metadata(p);
  if(m&&(m.size!==size||m.sha256!==sha256)){if(input.restart!==true)throw fail(409,'Có gói nạp dở khác. Chọn lại đúng gói hoặc bắt đầu lại.');await clear(p);m=null;}
  if(!m){await space(p,size);await fs.rm(p.part,{force:true});const tmp=path.join(p.dir,'.meta-'+randomUUID());
   try{await fs.writeFile(tmp,JSON.stringify({size,sha256}),{flag:'wx',mode:0o600});await fs.rename(tmp,p.meta);}finally{await fs.rm(tmp,{force:true});}m={size,sha256};}
  const offset=await offsetOf(p);if(offset>size)throw fail(409,'Dữ liệu nạp tạm vượt giới hạn. Hủy gói tạm rồi thử lại.');
  await space(p,size-offset);return finish(root,p,m,offset);
 });
}
async function appendNovel(req,root){
 return transfer(async()=>{
  const p=transferPaths(root),hash=req.headers['upload-sha256'],done=await receipt(root,hash);
  if(done)return done;
  if(req.headers['content-type']!=='application/octet-stream')throw fail(415,'Chọn kiểu dữ liệu nạp theo phần.');
  const n=Number(req.headers['content-length']),offset=Number(req.headers['upload-offset']);
  if(!Number.isSafeInteger(n)||n<1||n>CHUNK)throw fail(413,'Mỗi phần tối đa 2 MiB.');
  if(req.headers['upload-offset']===undefined||!Number.isSafeInteger(offset)||offset<0)throw fail(400,'Vị trí nạp không hợp lệ.');
  const m=await metadata(p);if(!m||m.sha256!==hash)throw fail(409,'Phiên nạp không khớp. Đồng bộ lại.');
  identity(m.size,m.sha256);const current=await offsetOf(p);
  if(current!==offset||n>m.size-current)throw fail(409,'Vị trí nạp đã thay đổi. Đồng bộ lại.');
  await space(p,m.size-current);let bytes=0;const chunks=[];
  for await(const chunk of req){bytes+=chunk.length;if(bytes>n)throw fail(400,'Phần nạp vượt kích thước.');chunks.push(chunk);}
  if(bytes!==n)throw fail(400,'Phần nạp chưa đủ dữ liệu.');
  const file=await fs.open(p.part,constants.O_WRONLY|constants.O_CREAT|constants.O_APPEND|constants.O_NOFOLLOW,0o600);
  try{await file.writeFile(Buffer.concat(chunks,bytes));await file.sync();}finally{await file.close();}
  return finish(root,p,m,current+bytes);
 });
}
async function cancelNovel(root){return transfer(async()=>{await clear(transferPaths(root));return {state:'cancelled'};});}
module.exports={importBangtan,resumeNovel,appendNovel,cancelNovel};

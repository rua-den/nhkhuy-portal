'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream'),{createHash}=require('node:crypto'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const service=require('../src/services/bangtan-import');
const sha=b=>createHash('sha256').update(b).digest('hex');
const request=(bytes,offset,hash,declared=bytes.length)=>Object.assign(Readable.from([bytes]),{headers:{'content-type':'application/octet-stream','content-length':String(declared),'upload-offset':String(offset),'upload-sha256':hash}});
test('novel partial upload resumes without publishing, rejects truncated and wrong-offset chunks, rejects invalid complete archive',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'novel-resume-'));
 try{
  const data=Buffer.alloc(3*1024*1024,97), hash=sha(data), first=data.subarray(0,2*1024*1024), last=data.subarray(first.length);
  const init=()=>service.resumeNovel(root,{size:data.length,sha256:hash});
  assert.equal((await init()).offset,0);
  assert.equal((await service.appendNovel(request(first,0,hash),root)).offset,first.length);
  assert.equal((await init()).offset,first.length);
  await assert.rejects(service.appendNovel(request(last,0,hash),root),{status:409});
  await assert.rejects(service.appendNovel(request(last.subarray(0,3),first.length,hash,last.length),root),{status:400});
  assert.equal((await init()).offset,first.length);
  await assert.rejects(service.resumeNovel(root,{size:data.length,sha256:'a'.repeat(64)}),{status:409});
  await assert.rejects(service.appendNovel(request(last,first.length,hash),root),{status:400});
  await assert.rejects(fs.stat(path.join(root,'current')),{code:'ENOENT'});
  assert.equal((await init()).offset,0);
  assert.equal((await service.cancelNovel(root)).state,'cancelled');
 }finally{await fs.rm(root,{recursive:true,force:true})}
});

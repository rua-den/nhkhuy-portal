'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {Readable}=require('node:stream'),{createHash}=require('node:crypto');
const {resumeClip,appendClip,cancelClip,putClip,listClips,clipStorage,CHUNK,LIMIT}=require('../src/services/bangtan-clips');
const digest=x=>createHash('sha256').update(x).digest('hex');
function atom(type,data){const h=Buffer.alloc(8);h.writeUInt32BE(8+data.length);h.write(type,4);return Buffer.concat([h,Buffer.from(data)]);}
const clip=data=>Buffer.concat([atom('ftyp','isom\0\0\0\0'),atom('moov','fixture'),atom('mdat',data)]);
function request(data,headers){const r=Readable.from([data]);r.headers=headers;return r;}
async function dirTest(fn){const d=await fs.mkdtemp(path.join(os.tmpdir(),'bangtan-resume-'));try{await fn(d);}finally{await fs.rm(d,{recursive:true,force:true});}}
const input=data=>({size:data.length,sha256:digest(data)});
function piece(data,offset,sha256,overrides={}){return request(data,{'content-type':'application/octet-stream','content-length':String(data.length),'upload-offset':String(offset),'upload-sha256':sha256,...overrides});}
const finalPath=(d,id)=>path.join(d,'clips',id+'.mp4');
test('resumes after a new handshake; truncated/mismatched chunks never advance offset; verify SHA and atomically publish',()=>dirTest(async d=>{
 const data=clip(Buffer.alloc(CHUNK+111,9)),meta=input(data),id='CH003';
 assert.equal((await resumeClip(d,id,meta)).offset,0);
 assert.deepEqual(await listClips(d),[]);
 assert.equal((await appendClip(piece(data.subarray(0,CHUNK),0,meta.sha256),d,id)).offset,CHUNK);
 assert.equal((await resumeClip(d,id,meta)).offset,CHUNK);
 await assert.rejects(appendClip(piece(Buffer.from('x'),0,meta.sha256),d,id),{status:409});
 await assert.rejects(appendClip(piece(Buffer.from('x'),CHUNK,'0'.repeat(64)),d,id),{status:409});
 await assert.rejects(appendClip(piece(Buffer.from('x'),CHUNK,meta.sha256,{'content-length':'5'}),d,id),{status:400});
 assert.equal((await resumeClip(d,id,meta)).offset,CHUNK);
 assert.deepEqual(await listClips(d),[]);
 const res=await appendClip(piece(data.subarray(CHUNK),CHUNK,meta.sha256),d,id);
 assert.equal(res.state,'complete');assert.equal(res.sha256,meta.sha256);
 assert.deepEqual(await fs.readFile(finalPath(d,id)),data);
 assert.deepEqual(await listClips(d),[id]);
 assert.equal((await resumeClip(d,id,input(clip('not replacement')))).state,'existing');
 assert.equal((await appendClip(piece(Buffer.from('x'),0,meta.sha256),d,id)).state,'existing');
 assert.equal((await cancelClip(d,id)).state,'cancelled');
 assert.deepEqual(await fs.readFile(finalPath(d,id)),data);
 assert.deepEqual(await fs.readdir(path.join(d,'clips','.partial')),[]);
}));
test('invalid lengths, digests, containers, and staged mismatch never publish',()=>dirTest(async d=>{
 const data=clip('good'),id='CH004',meta=input(data);
 await assert.rejects(resumeClip(d,'CH213',meta),{status:404});
 await assert.rejects(resumeClip(d,id,{size:LIMIT+1,sha256:meta.sha256}),{status:413});
 await assert.rejects(resumeClip(d,id,{size:0,sha256:meta.sha256}),{status:400});
 await assert.rejects(resumeClip(d,id,{size:5,sha256:'bad'}),{status:400});
 await resumeClip(d,id,meta);
 await assert.rejects(resumeClip(d,id,input(clip('different'))),{status:409});
 await assert.rejects(appendClip(piece(Buffer.alloc(CHUNK+1),0,meta.sha256),d,id),{status:413});
 await assert.rejects(appendClip(piece(Buffer.from('x'),0,meta.sha256,{'content-type':'video/mp4'}),d,id),{status:415});
 const wrong=Buffer.from(data);wrong[wrong.length-1]^=1;
 await assert.rejects(appendClip(piece(wrong,0,meta.sha256),d,id),{status:400});
 assert.equal((await resumeClip(d,id,meta)).offset,0);
 const nonmp4=Buffer.from('not an mp4'),bad=input(nonmp4);
 await resumeClip(d,id,{...bad,restart:true});
 await assert.rejects(appendClip(piece(nonmp4,0,bad.sha256),d,id),{status:400});
 assert.deepEqual(await listClips(d),[]);
}));
test('one active write at a time, bounded staged chapters, cancel reclaims only partial state',()=>dirTest(async d=>{
 const data=clip('fixture'),meta=input(data);
 const a=resumeClip(d,'CH001',meta);
 await assert.rejects(resumeClip(d,'CH002',meta),{status:409});
 await a;
 for(const id of ['CH002','CH003','CH004'])await resumeClip(d,id,meta);
 await assert.rejects(resumeClip(d,'CH005',meta),{status:409});
 await cancelClip(d,'CH002');
 assert.equal((await resumeClip(d,'CH005',meta)).offset,0);
 const storage=await clipStorage(d);
 assert.equal(storage.chunkSize,CHUNK);assert.equal(storage.maxPartial,4);assert.ok(storage.availableBytes>0);
}));
test('all 212 ordered synthetic chapter IDs, 5 historical clips unchanged and bulk resumes skip complete chapters',()=>dirTest(async d=>{
 const prior=new Set(['CH001','CH002','CH005','CH059','CH072']),original=clip('prior');
 for(const id of prior)await putClip(request(original,{'content-type':'video/mp4','content-length':String(original.length)}),d,id);
 for(let i=1;i<=212;i++){
  const id='CH'+String(i).padStart(3,'0'),data=clip(id),meta=input(data),res=await resumeClip(d,id,meta);
  if(prior.has(id)){assert.equal(res.state,'existing');continue;}
  assert.equal(res.offset,0);
  assert.equal((await appendClip(piece(data,0,meta.sha256),d,id)).state,'complete');
 }
 const all=await listClips(d);assert.equal(all.length,212);assert.equal(all[0],'CH001');assert.equal(all[211],'CH212');
 for(const id of prior)assert.deepEqual(await fs.readFile(finalPath(d,id)),original);
 for(const id of all)assert.equal((await resumeClip(d,id,input(clip('different')))).state,'existing');
}));

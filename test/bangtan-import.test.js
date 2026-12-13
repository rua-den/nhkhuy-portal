'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream'),{gzipSync}=require('node:zlib'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {importBangtan}=require('../src/services/bangtan-import');
function req(value){
 const b=gzipSync(JSON.stringify(value));
 const r=Readable.from([b]);
 r.headers={'content-type':'application/gzip','content-length':String(b.length)};
 return r;
}
test('import rejects invalid packs before any publication',async()=>{
 const d=await fs.mkdtemp(path.join(os.tmpdir(),'bangtan-import-'));
 try{
  await assert.rejects(importBangtan(req({kind:'bangtan-preview-v1',through:1,files:{}}),d),{status:400});
  await assert.rejects(importBangtan(req({kind:'bangtan-preview-v1',through:213,files:{}}),d),{status:400});
  assert.deepEqual(await fs.readdir(d),[]);
 }finally{await fs.rm(d,{recursive:true,force:true})}
});

test('admit full-story size and retain the bounded compressed upload limit',async()=>{
 const d=await fs.mkdtemp(path.join(os.tmpdir(),'bangtan-limit-'));
 const mib=1024*1024;
 const declaredRequest=size=>{
  const r=Readable.from([Buffer.from('incomplete test payload')]);
  r.headers={'content-type':'application/gzip','content-length':String(size)};
  return r;
 };
 try{
  // Still reject truncation; these now reach the upload body check.
  for(const size of [106*mib,120*mib]){
   await assert.rejects(importBangtan(declaredRequest(size),d),{status:400,message:'Gói nạp chưa đủ dữ liệu.'});
  }
  await assert.rejects(importBangtan(declaredRequest(120*mib+1),d),{status:413,message:'Gói nạp vượt giới hạn 120 MiB.'});
  await assert.rejects(importBangtan(declaredRequest(0),d),{status:413});
  assert.deepEqual(await fs.readdir(d),[]);
 }finally{await fs.rm(d,{recursive:true,force:true})}
});

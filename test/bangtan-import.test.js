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

'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net'),{spawn}=require('node:child_process');
const {openDatabase}=require('../src/db/database'),{createAuth}=require('../src/auth/service');
async function freePort(){const server=net.createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
test('HTTP auth flow protects admin APIs and enforces CSRF',async t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'portal-http-auth-')),port=await freePort();let db,child,logs='';
 try{
  db=openDatabase(path.join(directory,'portal.sqlite'));await createAuth(db,{secureCookies:false}).bootstrap('owner','integration-password-123');db.close();db=null;
  const bangtan=path.join(directory,'bangtan','current');
  fs.mkdirSync(path.join(bangtan,'chapters'),{recursive:true});
  fs.mkdirSync(path.join(bangtan,'art','CH001'),{recursive:true});
  fs.writeFileSync(path.join(bangtan,'index.html'),'<h1>Tiểu thuyết Bangtan</h1>');
  fs.writeFileSync(path.join(bangtan,'chapters','CH001.html'),'<h1>Chương 1</h1>');
  fs.writeFileSync(path.join(bangtan,'art','CH001','CH001-01.webp'),Buffer.from('test fixture'));
  fs.writeFileSync(path.join(directory,'private-test.txt'),'must not be served');
  fs.symlinkSync(path.join(directory,'private-test.txt'),path.join(bangtan,'chapters','CH002.html'));
  child=spawn(process.execPath,['src/server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,HOST:'127.0.0.1',PORT:String(port),PORTAL_DATA_DIR:directory,PORTAL_COOKIE_SECURE:'false',BASE_DOMAIN:'nhkhuy.run.place',PLAYROOM_PUBLIC_URL:'https://playroom.nhkhuy.run.place'},stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',x=>logs+=x);child.stderr.on('data',x=>logs+=x);
  const base='http://127.0.0.1:'+port;let ready=false;
  for(let i=0;i<50;i++){if(child.exitCode!==null)throw new Error('Portal exited: '+logs);try{const r=await fetch(base+'/api/health');if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}
  assert.equal(ready,true,'server did not become ready: '+logs);
  const denied=await fetch(base+'/api/admin/services');assert.equal(denied.status,401);
  const privateApi=await fetch(base+'/api/services');assert.equal(privateApi.status,401);
  const importDenied=await fetch(base+'/api/bangtan/import',{method:'POST'});assert.equal(importDenied.status,401);
  const ttReqApiDenied=await fetch(base+'/api/tt-req/jobs');assert.equal(ttReqApiDenied.status,401);
  const ttReqPageDenied=await fetch(base+'/tt-req/',{redirect:'manual'});assert.equal(ttReqPageDenied.status,302);assert.equal(ttReqPageDenied.headers.get('location'),'/login.html');
  for(const route of ['/','/index.html','/app.js','/admin.html','/clip-studio','/clip-studio/','/clip-studio/plan.js','/clip-studio/score.ogg','/clip-studio/local.html','/clip-studio/gen-local-windows.zip','/clip-studio/packs/cung-trang.json','/clip-studio/album/gym-hook.webp','/bangtan/','/bangtan/chapters/CH001.html','/bangtan/art/CH001/CH001-01.webp']){const response=await fetch(base+route,{redirect:'manual'});assert.equal(response.status,302,route+' must be private');assert.equal(response.headers.get('location'),'/login.html')}
  const loginPage=await fetch(base+'/login.html');assert.equal(loginPage.status,200);
  const loginScript=await fetch(base+'/login.js');assert.equal(loginScript.status,200);
  const stylesheet=await fetch(base+'/styles.css');assert.equal(stylesheet.status,200);
  const badOrigin=await fetch(base+'/api/auth/login',{method:'POST',headers:{origin:'https://attacker.invalid','content-type':'application/json'},body:JSON.stringify({username:'owner',password:'integration-password-123'})});assert.equal(badOrigin.status,403);
  
  const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'owner',password:'integration-password-123'})});
  assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];assert.match(login.headers.get('set-cookie'),/HttpOnly/);assert.match(login.headers.get('set-cookie'),/SameSite=Lax/);
  const me=await fetch(base+'/api/auth/me',{headers:{cookie}});assert.equal(me.status,200);const session=await me.json();assert.equal(session.user.username,'owner');
  const pageAllowed=await fetch(base+'/',{headers:{cookie},redirect:'manual'});assert.equal(pageAllowed.status,200);
  const home=await pageAllowed.text();
  for(const route of ['/clip-studio/','/tt-req/','/video.html','/admin.html']) assert.ok(home.includes('href="'+route+'"'),route+' must be discoverable on Home');
  assert.ok(home.includes('href="/bangtan/"'));
  for(const route of ['/bangtan/','/bangtan/chapters/CH001.html','/bangtan/art/CH001/CH001-01.webp']){
   const response=await fetch(base+route,{headers:{cookie}});
   assert.equal(response.status,200,route);
   assert.equal(response.headers.get('cache-control'),'private, no-store');
   assert.match(response.headers.get('x-robots-tag'),/noindex/);
  }
  for(const route of ['/bangtan/chapters/CH002.html','/bangtan/chapters/CH042.html','/bangtan/source/CH001.html','/bangtan/portal.sqlite']){
   const response=await fetch(base+route,{headers:{cookie}});assert.equal(response.status,404,route);
  }
  const importPage=await fetch(base+'/bangtan-import.html',{headers:{cookie}});assert.equal(importPage.status,200);
  const withoutOrigin=await fetch(base+'/api/bangtan/import',{method:'POST',headers:{cookie,'x-csrf-token':session.csrfToken}});assert.equal(withoutOrigin.status,403);
  const withoutToken=await fetch(base+'/api/bangtan/import',{method:'POST',headers:{cookie,origin:base}});assert.equal(withoutToken.status,403);
  const wrongType=await fetch(base+'/api/bangtan/import',{method:'POST',headers:{cookie,origin:base,'x-csrf-token':session.csrfToken}});assert.equal(wrongType.status,415);
  const novelResume=base+'/api/bangtan/import/resume';
  for(const method of ['POST','PUT','DELETE']){
   assert.equal((await fetch(novelResume,{method})).status,401);
   assert.equal((await fetch(novelResume,{method,headers:{cookie,origin:base}})).status,403);
  }
  const novelHeaders={cookie,origin:base,'x-csrf-token':session.csrfToken,'content-type':'application/json'};
  const invalidNovel=await fetch(novelResume,{method:'POST',headers:novelHeaders,body:JSON.stringify({size:1,sha256:'a'.repeat(64)})});
  assert.equal(invalidNovel.status,200);
  assert.equal((await invalidNovel.json()).offset,0);
  assert.equal((await fetch(base+'/bangtan/.novel-partial/upload.json',{headers:{cookie}})).status,404);
  assert.equal((await fetch(novelResume,{method:'DELETE',headers:novelHeaders})).status,200);
  // The clip catalog, upload and byte-range playback are independent of novel snapshots.
  const clipApi=base+'/api/bangtan/clips',clipPage=base+'/bangtan-clips.html';
  const oneClip=clipApi+'/CH001',media=base+'/bangtan/clips/CH001.mp4';
  assert.equal((await fetch(clipApi)).status,401);
  for(const url of [clipPage,media]){
   const denied=await fetch(url,{redirect:'manual',headers:{range:'bytes=0-9'}});
   assert.equal(denied.status,302);
   assert.equal(denied.headers.get('location'),'/login.html');
  }
  assert.match(home,/href="\/bangtan-clips\.html"/);
  const view=await fetch(clipPage,{headers:{cookie}});
  assert.equal(view.headers.get('cache-control'),'private, no-store');
  assert.match(await view.text(),/<video id="clip-player"/);
  assert.deepEqual(await (await fetch(clipApi,{headers:{cookie}})).json(),{chapters:[]});
  const atom=(type,data)=>{
   const h=Buffer.alloc(8);h.writeUInt32BE(8+data.length);h.write(type,4);return Buffer.concat([h,Buffer.from(data)]);
  };
  const clip=(marker)=>Buffer.concat([atom('ftyp','isom\0\0\0\0'),atom('moov','test'),atom('mdat',marker)]);
  const upload=clip('first test content');
  const submit=(url,headers={},body=upload)=>fetch(url,{method:'PUT',headers:{'content-type':'video/mp4',...headers},body});
  const allowed={cookie,origin:base,'x-csrf-token':session.csrfToken};
  assert.equal((await submit(oneClip)).status,401);
  assert.equal((await submit(oneClip,{cookie,origin:base})).status,403);
  assert.equal((await submit(oneClip,{...allowed,origin:'https://attacker.invalid'})).status,403);
  assert.equal((await submit(clipApi+'/CH213',allowed)).status,404);
  assert.equal((await submit(oneClip,{...allowed,'content-type':'text/html'})).status,415);
  assert.equal((await submit(oneClip,allowed,upload.subarray(0,-1))).status,400);
  const saved=await submit(oneClip,allowed);
  assert.equal(saved.status,201);assert.deepEqual(await saved.json(),{chapter:'CH001',bytes:upload.length,page:'/bangtan-clips.html#CH001'});
  const full=await fetch(media,{headers:{cookie}});
  assert.equal(full.headers.get('content-type'),'video/mp4');assert.equal(full.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(Buffer.from(await full.arrayBuffer()),upload);
  for(const [range,start,end] of [['bytes=4-12',4,12],['bytes=-5',upload.length-5,upload.length-1],['bytes=8-',8,upload.length-1]]){
   const part=await fetch(media,{headers:{cookie,range}});assert.equal(part.status,206);
   assert.equal(part.headers.get('content-range'),'bytes '+start+'-'+end+'/'+upload.length);
   assert.deepEqual(Buffer.from(await part.arrayBuffer()),upload.subarray(start,end+1));
  }
  const head=await fetch(media,{method:'HEAD',headers:{cookie}});
  assert.equal(head.headers.get('content-length'),String(upload.length));assert.equal(head.headers.get('accept-ranges'),'bytes');
  const outOfRange=await fetch(media,{headers:{cookie,range:'bytes=99999-'}});
  assert.equal(outOfRange.status,416);assert.equal(outOfRange.headers.get('content-range'),'bytes */'+upload.length);
  assert.equal((await submit(oneClip,allowed,Buffer.from('broken upload'))).status,400);
  assert.deepEqual(Buffer.from(await (await fetch(media,{headers:{cookie}})).arrayBuffer()),upload);
  const replacement=clip('updated');
  assert.equal((await submit(oneClip,allowed,replacement)).status,201);
  assert.equal((await submit(clipApi+'/CH212',allowed,clip('chapter not staged for reading'))).status,201);
  assert.deepEqual(await (await fetch(clipApi,{headers:{cookie}})).json(),{chapters:['CH001','CH212']});
  assert.deepEqual(Buffer.from(await (await fetch(media,{headers:{cookie}})).arrayBuffer()),replacement);
  const resume=clipApi+'/CH003/resume',storage=clipApi+'/storage';
  const resumable=clip('synthetic fixture for interrupted batch'),sha=require('node:crypto').createHash('sha256').update(resumable).digest('hex');
  const openUpload=(headers=allowed)=>fetch(resume,{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({size:resumable.length,sha256:sha})});
  const chunkUpload=(bytes,offset,headers=allowed)=>fetch(resume,{method:'PUT',headers:{...headers,'content-type':'application/octet-stream','upload-offset':String(offset),'upload-sha256':sha},body:bytes});
  assert.equal((await fetch(storage)).status,401);
  assert.equal((await fetch(storage,{headers:{cookie,origin:'https://attacker.invalid'}})).status,403);
  assert.equal((await fetch(storage,{headers:{cookie}})).status,200);
  assert.equal((await openUpload({})).status,401);
  assert.equal((await openUpload({cookie})).status,403);
  assert.equal((await openUpload({...allowed,origin:'https://attacker.invalid'})).status,403);
  assert.equal((await openUpload()).status,200);
  const half=Math.floor(resumable.length/2);
  assert.equal((await chunkUpload(resumable.subarray(0,half),0,{})).status,401);
  assert.equal((await chunkUpload(resumable.subarray(0,half),0,{cookie,origin:base})).status,403);
  assert.equal((await chunkUpload(resumable.subarray(0,half),0)).status,200);
  assert.equal((await fetch(base+'/bangtan/clips/CH003.mp4',{headers:{cookie}})).status,404);
  assert.equal((await fetch(base+'/bangtan/clips/.partial/CH003.part',{headers:{cookie}})).status,404);
  const renewed=await openUpload();assert.equal((await renewed.json()).offset,half);
  assert.equal((await chunkUpload(resumable.subarray(0,half),0)).status,409);
  const finish=await chunkUpload(resumable.subarray(half),half);assert.equal(finish.status,201);assert.equal((await finish.json()).sha256,sha);
  assert.deepEqual(Buffer.from(await (await fetch(base+'/bangtan/clips/CH003.mp4',{headers:{cookie}})).arrayBuffer()),resumable);
  assert.equal((await fetch(resume,{method:'DELETE',headers:{cookie,origin:base}})).status,403);
  assert.equal((await fetch(resume,{method:'DELETE',headers:allowed})).status,200);
  assert.equal((await openUpload()).status,200);assert.equal((await (await openUpload()).json()).state,'existing');
  assert.deepEqual(Buffer.from(await (await fetch(base+'/bangtan/clips/CH003.mp4',{headers:{cookie}})).arrayBuffer()),resumable);
  fs.renameSync(bangtan,bangtan+'-prev');
  assert.equal((await fetch(media,{method:'HEAD',headers:{cookie}})).status,200);
  fs.renameSync(bangtan+'-prev',bangtan);
  assert.equal(await (await fetch(base+'/bangtan/chapters/CH001.html',{headers:{cookie}})).text(),'<h1>Chương 1</h1>');
  const studioRedirect=await fetch(base+'/clip-studio',{headers:{cookie},redirect:'manual'});assert.equal(studioRedirect.status,302);assert.equal(studioRedirect.headers.get('location'),'/clip-studio/');
  const studio=await fetch(base+'/clip-studio/',{headers:{cookie}});assert.equal(studio.status,200);assert.match(await studio.text(),/Xưởng Clip/);
  assert.equal(studio.headers.get('cache-control'),'private, no-cache');
  assert.match(studio.headers.get('permissions-policy'),/microphone=\(self\)/);
  assert.match(pageAllowed.headers.get('permissions-policy'),/microphone=\(\)/);
  for(const [file,type] of [['plan.js','text/javascript'],['local.html','text/html'],['local-review.js','text/javascript'],['gen-local-windows.zip','application/zip'],['scene-packs.js','text/javascript'],['dialogue.js','text/javascript'],['voices/moon-01.ogg','audio/ogg'],['packs/cung-trang.json','application/json'],['packs/khit-khi.json','application/json'],['album/gym-hook.webp','image/webp'],['app.js','text/javascript'],['engine.js','text/javascript'],['style.css','text/css'],['score.ogg','audio/ogg'],['fonts/NotoSans-Bold.woff','font/woff']]){
   const asset=await fetch(base+'/clip-studio/'+file,{headers:{cookie}});
   assert.equal(asset.status,200,file);
   assert.ok(asset.headers.get('content-type').startsWith(type));
   if(file.endsWith('.json'))assert.equal((await asset.json()).kind,'clip-scene-pack');else await asset.arrayBuffer();
  }
  const ownerServices=await fetch(base+'/api/services',{headers:{cookie}});
  assert.equal(ownerServices.status,200);
  const playroom=(await ownerServices.json()).filter(service=>service.id==='playroom');
  assert.equal(playroom.length,1);
  assert.equal(playroom[0].url,'https://playroom.nhkhuy.run.place');
  const ttReqPage=await fetch(base+'/tt-req/',{headers:{cookie}});assert.equal(ttReqPage.status,200);assert.match(await ttReqPage.text(),/WORKBENCH/);
  const ttReqAsset=await fetch(base+'/tt-req/app.js',{headers:{cookie}});assert.equal(ttReqAsset.status,200);
  const ttReqJobsDenied=await fetch(base+'/api/tt-req/jobs',{headers:{cookie,origin:'https://attacker.invalid'}});assert.equal(ttReqJobsDenied.status,403);
  const ttReqNoCsrf=await fetch(base+'/api/tt-req/jobs',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name:'no csrf'})});assert.equal(ttReqNoCsrf.status,403);
  const ttReqJobs=await fetch(base+'/api/tt-req/jobs',{headers:{cookie}});assert.equal(ttReqJobs.status,200);assert.deepEqual(await ttReqJobs.json(),[]);
  const ttReqParse=await fetch(base+'/api/tt-req/parse-curl',{method:'POST',headers:{cookie,'content-type':'application/json','x-csrf-token':session.csrfToken},body:JSON.stringify({curl:'curl https://example.com -X POST -H \'Content-Type: application/json\' -d \'{}\''})});assert.equal(ttReqParse.status,200);assert.equal((await ttReqParse.json()).request.method,'POST');
  const ttReqSend=await fetch(base+'/api/tt-req/send',{method:'POST',headers:{cookie,'content-type':'application/json','x-csrf-token':session.csrfToken},body:JSON.stringify({method:'GET',url:'http://127.0.0.1/api/health'})});assert.equal(ttReqSend.status,200);assert.match((await ttReqSend.json()).result.error,/non-public/);
  const ttReqCreate=await fetch(base+'/api/tt-req/jobs',{method:'POST',headers:{cookie,'content-type':'application/json','x-csrf-token':session.csrfToken},body:JSON.stringify({name:'integration job',enabled:false,intervalSec:0,steps:[{method:'GET',url:'https://example.com'}]})});assert.equal(ttReqCreate.status,201);
  const loginWhileAuthenticated=await fetch(base+'/login.html',{headers:{cookie},redirect:'manual'});assert.equal(loginWhileAuthenticated.status,302);assert.equal(loginWhileAuthenticated.headers.get('location'),'/');
  const admin=await fetch(base+'/api/admin/services',{headers:{cookie}});assert.equal(admin.status,200);const registry=await admin.json();assert.ok(registry.services.length>=2);
  const first=registry.services[0],payload=JSON.stringify({enabled:!first.enabled});
  const noCsrf=await fetch(base+'/api/admin/services/'+first.id,{method:'PATCH',headers:{cookie,'content-type':'application/json'},body:payload});assert.equal(noCsrf.status,403);
  const changed=await fetch(base+'/api/admin/services/'+first.id,{method:'PATCH',headers:{cookie,'content-type':'application/json','x-csrf-token':session.csrfToken},body:payload});assert.equal(changed.status,200);
  const privateAfter=await fetch(base+'/api/services',{headers:{cookie}});assert.equal(privateAfter.status,200);assert.equal((await privateAfter.json()).some(service=>service.id===first.id),!first.enabled);
  const partial=await fetch(base+'/api/admin/services/'+first.id,{method:'PATCH',headers:{cookie,'content-type':'application/json','x-csrf-token':session.csrfToken},body:JSON.stringify({name:'Updated test name'})});assert.equal(partial.status,200);assert.equal((await partial.json()).service.enabled,!first.enabled);
  const logout=await fetch(base+'/api/auth/logout',{method:'POST',headers:{cookie,'x-csrf-token':session.csrfToken}});assert.equal(logout.status,204);
  const expired=await fetch(base+'/api/admin/services',{headers:{cookie}});assert.equal(expired.status,401);
 }finally{
  if(child){child.kill('SIGTERM');await new Promise(resolve=>{const timer=setTimeout(resolve,3000);child.once('exit',()=>{clearTimeout(timer);resolve()})})}
  if(db)db.close();fs.rmSync(directory,{recursive:true,force:true});
 }
});

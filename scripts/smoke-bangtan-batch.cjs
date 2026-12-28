// Disposable localhost owner and synthetic media only. No production session.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn,execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {openDatabase}=require('../src/db/database'),{createAuth}=require('../src/auth/service');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function freePort(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
(async()=>{
 const d=await fs.mkdtemp(path.join(os.tmpdir(),'bangtan-browser-')),port=await freePort(),base='http://127.0.0.1:'+port;
 let child,browser;
 try{
  const db=openDatabase(path.join(d,'portal.sqlite'));await createAuth(db,{secureCookies:false}).bootstrap('owner','batch-smoke-test-only');db.close();
  const existing=path.join(d,'Bangtan-CH001-Full.mp4'),fresh=path.join(d,'Bangtan-CH003-Full.mp4');
  for(const [file,size,seconds] of [[existing,'320x180','1'],[fresh,'1280x720','8']]){
   execFileSync(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=size='+size+':rate=30','-t',seconds,'-c:v','libx264','-crf','0','-preset','ultrafast','-movflags','+faststart',file]);
  }
  const oldBytes=await fs.readFile(existing),newBytes=await fs.readFile(fresh);
  assert.ok(newBytes.length>2*1024*1024,'fixture spans multiple chunks');
  const clips=path.join(d,'bangtan','clips');await fs.mkdir(clips,{recursive:true});await fs.writeFile(path.join(clips,'CH001.mp4'),oldBytes);
  child=spawn(process.execPath,['src/server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PORTAL_DATA_DIR:d,PORTAL_COOKIE_SECURE:'false'},stdio:['ignore','pipe','pipe']});
  let logs='';child.stdout.on('data',x=>logs+=x);child.stderr.on('data',x=>logs+=x);
  let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(ready,logs);
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/bangtan-clips.html');assert.equal(new URL(page.url()).pathname,'/login.html');
  await page.locator('#username').fill('owner');await page.locator('#password').fill('batch-smoke-test-only');await page.locator('#submit').click();await page.waitForURL(base+'/');
  await page.getByRole('link',{name:/Clip Bangtan/}).click();await page.waitForURL(base+'/bangtan-clips.html');
  await page.locator('#batch-files').setInputFiles([fresh,existing]);
  // Pause after exactly one accepted real HTTP chunk; no modal/file replay shortcuts.
  let intercepted=false;
  await page.route('**/api/bangtan/clips/CH003/resume',async route=>{
   if(route.request().method()==='PUT'&&!intercepted){
    intercepted=true;const response=await route.fetch();assert.equal(response.status(),200);
    await page.locator('#batch-pause').click();await route.fulfill({response});
   }else await route.continue();
  });
  await page.locator('#clip-batch button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#batch-status').textContent.includes('Đã tạm dừng'));
  assert.equal((await fs.stat(path.join(clips,'.partial','CH003.part'))).size,2*1024*1024);
  assert.deepEqual(await fs.readdir(clips).then(x=>x.filter(n=>n.endsWith('.mp4'))),['CH001.mp4']);
  await page.unrouteAll({behavior:'wait'});await page.reload();await page.locator('#batch-files').setInputFiles([fresh,existing]);
  // Simulate lost HTTP response *after* server commits the next chunk. Client
  // must re-handshake, not duplicate bytes or replace an existing published file.
  let lost=false;
  await page.route('**/api/bangtan/clips/CH003/resume',async route=>{
   if(route.request().method()==='PUT'&&!lost){lost=true;const response=await route.fetch();assert.ok(response.ok());await route.abort('failed');}else await route.continue();
  });
  await page.locator('#clip-batch button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#batch-status').textContent.includes('Hoàn tất danh sách'),{},{timeout:60000});
  assert.match(await page.locator('#batch-status').textContent(),/1 mới · 1 đã có · 2\/2/);
  assert.equal(hash(await fs.readFile(path.join(clips,'CH001.mp4'))),hash(oldBytes));
  assert.equal(hash(await fs.readFile(path.join(clips,'CH003.mp4'))),hash(newBytes));
  assert.deepEqual(await fs.readdir(path.join(clips,'.partial')),[]);
  await page.locator('#clip-select').selectOption('CH003');
  await page.waitForFunction(()=>document.querySelector('#clip-player').readyState>=1);
  assert.equal(await page.locator('#clip-player').evaluate(v=>v.videoWidth),1280);
  await page.locator('#batch-files').setInputFiles([fresh,existing]);
  await page.locator('#clip-batch button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#batch-status').textContent.includes('0 mới · 2 đã có'));
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log(JSON.stringify({auth:'PASS',pause:'PASS',reload:'PASS',lostResponse:'PASS',skip:'PASS',idempotent:'PASS',sha:'PASS',actualMp4Metadata:'PASS',mobile:'PASS',errors,fixtureBytes:newBytes.length}));
 }finally{if(browser)await browser.close();if(child){child.kill();await new Promise(r=>child.once('exit',r));}await fs.rm(d,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});

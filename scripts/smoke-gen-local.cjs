// Run against a disposable local portal with the fixture account only.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {mkdir,readFile}=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base='http://127.0.0.1:4189', out=path.resolve(process.env.CLIP_SMOKE_OUT||'/tmp/xuong-gen-local-smoke');
async function main(){
 const sample=path.resolve(process.env.GEN_LOCAL_SAMPLE||'mo-trong-xuong.xuong.json');
 await mkdir(out,{recursive:true});
 const browser=await chromium.launch({
  ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']
 });
 try{
  const page=await browser.newPage({viewport:{width:1440,height:950},acceptDownloads:true});
  const posts=[], outOfOrigin=[],errors=[];
  page.on('request',r=>{
   if(r.method()==='POST')posts.push(new URL(r.url()).pathname);
   if(new URL(r.url()).origin!==base)outOfOrigin.push(r.url());
  });
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error'&&/Content Security Policy|Refused to/i.test(e.text()))errors.push(e.text());});
  await page.goto(base+'/clip-studio/local.html');
  assert.equal(new URL(page.url()).pathname,'/login.html');
  await page.locator('input[name=username]').fill('owner');
  await page.locator('input[name=password]').fill('clip-studio-smoke-test-only');
  await page.locator('#submit').click();
  await page.waitForURL(base+'/');
  await page.getByRole('link',{name:/Xưởng Clip 2D/}).click();
  await page.getByRole('link',{name:/Gen Local/}).click();
  await page.waitForURL(base+'/clip-studio/local.html');
  assert.ok(await page.getByRole('link',{name:'Tải bộ Gen Local Windows'}).isVisible());
  await page.locator('#example').click();
  assert.match(await page.locator('#idea').inputValue(),/\$200k/);
  const [prompt]=await Promise.all([page.waitForEvent('download'),page.locator('#saveIdea').click()]);
  assert.equal(prompt.suggestedFilename(),'prompt.txt');
  await page.locator('#project').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.waitForFunction(()=>document.querySelector('#loadStatus').textContent.includes('không hợp lệ'));
  await page.locator('#project').setInputFiles(sample);
  await page.waitForFunction(()=>!document.querySelector('#export').disabled);
  assert.match(await page.locator('#loadStatus').textContent(),/5 cảnh · 0:25 · 5 đoạn thoại/);
  const frame=await page.locator('canvas').screenshot({path:path.join(out,'first.png')});
  await page.locator('#seek').evaluate(input=>{input.value='11';input.dispatchEvent(new Event('input'));});
  assert.ok(!frame.equals(await page.locator('canvas').screenshot({path:path.join(out,'middle.png')})));
  await page.getByLabel('Chữ đầu cảnh',{exact:true}).first().fill('01:03 · KIỂM TRA');
  await page.getByLabel('Chữ đầu cảnh',{exact:true}).first().press('Tab');
  const [edited]=await Promise.all([page.waitForEvent('download'),page.locator('#saveProject').click()]);
  const saved=path.join(out,'da-sua.xuong.json');
  await edited.saveAs(saved);
  const parsed=JSON.parse(await readFile(saved,'utf8'));
  assert.equal(parsed.shots[0].label,'01:03 · KIỂM TRA');
  assert.ok(parsed.shots[0].audio);
  await page.locator('#project').setInputFiles(saved);
  await page.waitForFunction(()=>document.querySelector('#loadStatus').textContent.includes('5 đoạn thoại'));
  await page.locator('#export').click();
  await page.locator('#download').waitFor({state:'visible',timeout:40000});
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  const target=path.join(out,download.suggestedFilename());await download.saveAs(target);
  assert.match(await page.locator('#exportStatus').textContent(),/có thoại/);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(posts,['/api/auth/login']);assert.deepEqual(outOfOrigin,[]);assert.deepEqual(errors,[]);
  console.log('Gen Local browser smoke OK. Video: '+target);
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

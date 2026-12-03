// Run against a disposable local portal, never the production portal.
'use strict';
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const {createHash}=require('node:crypto');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base='http://127.0.0.1:4189';
const out=path.resolve(process.env.CLIP_SMOKE_OUT||'/tmp/clip-studio-smoke');
const hash=data=>createHash('sha256').update(data).digest('hex');

async function main(){
 await mkdir(out,{recursive:true});
 const browser=await chromium.launch({
  ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']
 });
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
  const issues=[],posts=[];
  page.on('pageerror',error=>issues.push(error.message));
  page.on('console',entry=>{if(entry.type()==='error'&&/Content Security Policy|Refused to/i.test(entry.text())) issues.push(entry.text());});
  page.on('request',request=>{if(request.method()==='POST')posts.push(new URL(request.url()).pathname);});
  await page.goto(base+'/clip-studio/');
  assert.equal(new URL(page.url()).pathname,'/login.html');
  await page.locator('input[name=username]').fill('owner');
  await page.locator('input[name=password]').fill('clip-studio-smoke-test-only');
  await page.locator('#submit').click();
  await page.waitForURL(base+'/');
  for(const name of ['Xưởng Clip 2D','TT Request','Video Embed','Admin Console'])assert.ok(await page.getByRole('link',{name:new RegExp(name,'i')}).isVisible());
  await page.screenshot({path:path.join(out,'home.png')});
  await page.getByRole('link',{name:/Xưởng Clip 2D/}).click();
  await page.waitForURL(base+'/clip-studio/');
  await page.waitForFunction(()=>!document.querySelector('#export').disabled);
  await page.locator('[data-example=oncall]').click();
  await page.locator('#prompt').fill('Tiêu đề: Nửa đêm, server báo sập\nHai bạn tên Nam và Bình, 15 giây.\nCâu kết: Server lên. Tao chưa ngủ.');
  await page.locator('#plan').click();
  assert.match(await page.locator('#status').textContent(),/Đã dựng 5 cảnh/);
  const seek=page.locator('#seek');
  const setTime=async t=>seek.evaluate((slider,value)=>{slider.value=String(value);slider.dispatchEvent(new Event('input'));},t);
  const stages=[];
  for(const t of [1,3,6,8.5,12]){
   await setTime(t);
   const png=await page.locator('canvas').screenshot({path:path.join(out,'shot-'+t+'.png')});
   stages.push(hash(png));
  }
  assert.equal(new Set(stages).size,5);
  await setTime(3);
  const motion1=await page.locator('canvas').screenshot();
  await setTime(3.28);
  assert.notEqual(hash(motion1),hash(await page.locator('canvas').screenshot()));
  await page.locator('.compose>details>summary').click();
  await page.getByText('Nhãn cảnh, lời thoại và đoạn kết',{exact:true}).click();
  await page.getByLabel('Thoại cảnh 4',{exact:true}).fill('Đã dọn log cũ.');
  const [json]=await Promise.all([page.waitForEvent('download'),page.locator('#savePlan').click()]);
  const saved=path.join(out,'plan.json');await json.saveAs(saved);
  await page.locator('[data-example=mountain]').click();
  await page.locator('#plan').click();
  await page.locator('#loadPlan').setInputFiles(saved);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Đã mở kịch bản'));
  assert.match(await page.locator('#status').textContent(),/Đã mở kịch bản/);
  await page.locator('#export').click();
  await page.locator('#cancelExport').click();
  await page.waitForFunction(()=>document.querySelector('#exportStatus').textContent.includes('Đã hủy'));
  // Export once for real, with the edited plan restored above.
  await page.locator('#export').click();
  await page.locator('#download').waitFor({state:'visible',timeout:35000});
  const [video]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  assert.match(video.suggestedFilename(),/\.(mp4|webm)$/);
  const file=path.join(out,video.suggestedFilename());
  await video.saveAs(file);
  await setTime(3.28);
  await page.screenshot({path:path.join(out,'studio.png')});
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.getByRole('link',{name:/Portal Home/}).click();
  assert.equal(new URL(page.url()).pathname,'/');
  assert.ok(await page.getByRole('link',{name:/Admin Console/}).isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(issues,[]);
  assert.deepEqual(posts,['/api/auth/login']);
  console.log('Browser smoke OK. Video: '+file);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});

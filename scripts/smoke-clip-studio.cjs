// Run against a disposable local portal, never the production portal.
'use strict';
const assert=require('node:assert/strict');
const {mkdir}=require('node:fs/promises');
const lunar=require('../public/clip-studio/packs/cung-trang.json');
const testGym=process.env.CLIP_SMOKE_GYM==='1';
const testAnime=process.env.CLIP_SMOKE_ANIME==='1';
const testVoice=testGym||testAnime||process.env.CLIP_SMOKE_VOICE==='1';
const testMoon=!testGym&&(testVoice||process.env.CLIP_SMOKE_MOON==='1');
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
  args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows',...(testVoice?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']:[])]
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
  if(testGym){
   await page.locator('[data-example=gym]').click();
   await page.locator('#plan').click();
   assert.match(await page.locator('#status').textContent(),/Cầu cuối/);
   assert.equal(await page.locator('#seek').getAttribute('max'),'25');
   assert.ok(await page.locator('#visualStyle').isHidden());
   assert.ok(await page.locator('#export').isEnabled());
  }else if(testMoon){
   await page.locator('#prompt').fill('Hai bạn du hành qua đáy đại dương và gặp cá voi.');
   await page.locator('#plan').click();
   assert.match(await page.locator('#status').textContent(),/Chưa có gói cảnh phù hợp/);
   assert.ok(await page.locator('#export').isDisabled());
   assert.ok(await page.locator('canvas').isHidden());
   await page.locator('.pack-tools summary').click();
   const custom={...lunar,id:'vuon-sao',title:'Vườn Sao',keywords:['vườn sao thử nghiệm'],stories:[lunar.stories[0]]};
   const file=(input,name,value)=>page.locator(input).setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
   await file('#loadPack','invalid.json',{...custom,version:99});
   await page.waitForFunction(()=>document.querySelector('#packStatus').textContent.includes('không hợp lệ'));
   await file('#loadPack','vuon-sao.json',custom);
   await page.waitForFunction(()=>document.querySelector('#packStatus').textContent.includes('Đã nạp Vườn Sao'));
   await page.locator('#prompt').fill('Làm clip ở vườn sao thử nghiệm.');
   await page.locator('#plan').click();
   assert.match(await page.locator('#status').textContent(),/từ gói Vườn Sao/);
   await page.reload();
   await page.waitForFunction(()=>!document.querySelector('#plan').disabled);
   await page.locator('.pack-tools summary').click();
   await page.getByRole('button',{name:'Gỡ Vườn Sao'}).click();
   await page.waitForFunction(()=>document.querySelector('#packStatus').textContent.includes('Đã gỡ Vườn Sao'));
   await page.locator('#prompt').fill('Chú thỏ dẫn Rùa đi ngắm Trái Đất');
   await page.locator('#plan').click();
   assert.match(await page.locator('#status').textContent(),/từ gói Cung Trăng/,await page.locator('#pack-list').textContent());
   assert.equal(await page.locator('#fields input').first().inputValue(),'Chú thỏ dẫn đường');
   // Exact prompt from Huy, including its original duration.
   await page.locator('#prompt').fill('Hai bạn tên Rùa và Nhi cùng bay lên cung trăng, cùng thấy chị Hằng chú thỏ, 25 giây'+(testAnime?'\nPhong cách: Anime mực':''));
   await page.locator('#plan').click();
   assert.match(await page.locator('#status').textContent(),/từ gói Cung Trăng/);
   assert.equal(await page.locator('#seek').getAttribute('max'),'25');
  }else{
   await page.locator('[data-example=oncall]').click();
   await page.locator('#prompt').fill('Tiêu đề: Nửa đêm, server báo sập\nHai bạn tên Nam và Bình, 15 giây.\nCâu kết: Server lên. Tao chưa ngủ.');
   await page.locator('#plan').click();
   assert.match(await page.locator('#status').textContent(),/Đã dựng 5 cảnh từ mẫu/);
  }
  if(testVoice&&!testGym){
   if(testAnime)assert.equal(await page.locator('#visualStyle').inputValue(),'anime-ink');
   await page.locator('#visualStyle').selectOption('');
   const original=await page.locator('canvas').screenshot();
   await page.locator('#visualStyle').selectOption(testAnime?'anime-ink':'retro-cel');
   assert.notEqual(hash(original),hash(await page.locator('canvas').screenshot()));
  }
  const seek=page.locator('#seek');
  const setTime=async t=>seek.evaluate((slider,value)=>{slider.value=String(value);slider.dispatchEvent(new Event('input'));},t);
  const stages=[];
  for(const t of ((testMoon||testGym)?[1.5,6,10,14.5,22]:[1,3,6,8.5,12])){
   await setTime(t);
   const png=await page.locator('canvas').screenshot({path:path.join(out,'shot-'+t+'.png')});
   stages.push(hash(png));
  }
  assert.equal(new Set(stages).size,5);
  const motionStart=(testMoon||testGym)?6:3;
  await setTime(motionStart);
  const motion1=await page.locator('canvas').screenshot();
  await setTime(motionStart+.28);
  assert.notEqual(hash(motion1),hash(await page.locator('canvas').screenshot()));
  await page.getByText('Chỉnh trước khi xuất',{exact:true}).click();
  await page.getByText('Nhãn cảnh, lời thoại và đoạn kết',{exact:true}).click();
  if(!testVoice)await page.getByLabel('Thoại cảnh 4',{exact:true}).fill(testMoon?'Chị Hằng ơi, tụi em đến rồi!':'Đã dọn log cũ.');
  const [json]=await Promise.all([page.waitForEvent('download'),page.locator('#savePlan').click()]);
  const saved=path.join(out,'plan.json');await json.saveAs(saved);
  if(testGym){
   const packed=require(saved);
   assert.equal(packed.visualStyle,'photo-album');
   assert.deepEqual(packed.names,['Khít','Khỉ']);
  }else if(testMoon){
   const packed=require(saved);
   assert.equal(packed.scenePack.storyId,'gap-chi-hang');
   assert.deepEqual(packed.names,['Rùa','Nhi']);
  }
  await page.locator('[data-example=mountain]').click();
  await page.locator('#plan').click();
  await page.locator('#loadPlan').setInputFiles(saved);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Đã mở kịch bản'));
  assert.match(await page.locator('#status').textContent(),/Đã mở kịch bản/);
  await page.locator('#export').click();
  await page.locator('#cancelExport').click();
  await page.waitForFunction(()=>document.querySelector('#exportStatus').textContent.includes('Đã hủy'));
  // Export once for real, with the plan restored above.
  if(testVoice){
   if(!testGym)assert.equal(await page.locator('#visualStyle').inputValue(),testAnime?'anime-ink':'retro-cel');
   await page.getByText('Lồng tiếng Việt',{exact:true}).click();
   await page.getByRole('button',{name:'Thu mic câu 1',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#voiceStatus').textContent.includes('Đang thu câu 1'));
   await page.waitForTimeout(800);
   await page.getByRole('button',{name:'Dừng thu câu 1',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#voiceStatus').textContent.includes('Đã gắn 1 câu'));
   await page.getByRole('button',{name:'Bỏ tiếng',exact:true}).click();
   const samples=path.join(__dirname,'../public/clip-studio/voices');
   await page.locator('#loadVoices').setInputFiles({
    name:'01.ogg',mimeType:'audio/ogg',buffer:await require('node:fs/promises').readFile(path.join(samples,testGym?'gym-01.ogg':'moon-01.ogg'))
   });
   await page.waitForFunction(()=>document.querySelector('#voiceStatus').textContent.includes('Đã gắn 1 câu'));
   await page.getByRole('button',{name:testGym?'Nạp thoại mẫu Cầu cuối':'Nạp thoại mẫu Cung Trăng'}).click();
   await page.waitForFunction(()=>document.querySelector('#voiceStatus').textContent.includes('Đã gắn 5 câu'));
  }
  await page.locator('#export').click();
  await page.locator('#download').waitFor({state:'visible',timeout:45000});
  if(testVoice)assert.match(await page.locator('#exportStatus').textContent(),/có 5 câu thoại/);
  const [video]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  assert.match(video.suggestedFilename(),/\.(mp4|webm)$/);
  const file=path.join(out,video.suggestedFilename());
  await video.saveAs(file);
  await setTime(motionStart+.28);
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

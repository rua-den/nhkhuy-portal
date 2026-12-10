'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {home}=require('../src/services/bangtan-home');
test('the novel homepage preserves design, counts, private links and the current frontier',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bangtan-home-'));
 try{
  const titles=Array.from({length:45},(_,i)=>{const id=String(i+1).padStart(3,'0');return '<li><a href="chapters/CH'+id+'.html">CH'+id+' · Tên &amp; thử · Bangtan Novel</a> · 10 tranh</li>'}).join('');
  await fs.writeFile(path.join(dir,'index.html'),'<ol>'+titles+'</ol>');
  const fallback=await home(dir);
  assert.match(fallback,/art\/CH001\/CH001-01\.webp/);
  await fs.mkdir(path.join(dir,'assets'));
  await fs.writeFile(path.join(dir,'assets','cover.png'),'test cover');
  const page=await home(dir);
  assert.match(page,/class="cover"/);assert.match(page,/assets\/cover\.png/);assert.match(page,/45\/212 chương đã lên/);
  assert.match(page,/450 tranh/);assert.match(page,/CH042–045 · Những mùa giải nối nhau/);
  assert.match(page,/id="q"/);assert.match(page,/id="theme"/);assert.match(page,/Tên &amp; thử/);
  assert.equal((page.match(/data-chapter=/g)||[]).length,45);
  assert.doesNotMatch(page,/CH046\.html/);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

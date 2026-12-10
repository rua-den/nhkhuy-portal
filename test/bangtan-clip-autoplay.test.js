'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../public/bangtan-clips.js'),'utf8');
async function screen({catalog=['CH001','CH002','CH004'],setting=null,blocked=false}={}){
 const els={};
 function make(){
  const events={};
  return {events,addEventListener:(type,fn)=>events[type]=fn,replaceChildren(){},setAttribute(){}};
 }
 const at=id=>els[id]??=make();
 const player=at('#clip-player'),location={hash:''};
 let plays=0;
 Object.assign(player,{pause(){},load(){},ended:false,async play(){plays++;if(blocked)throw new Error('not allowed');}});
 const localStorage={getItem:()=>setting,setItem:(key,value)=>{setting=value;}};
 vm.runInNewContext(script,{document:{querySelector:at,createElement:()=>make()},location,history:{replaceState(_state,_title,hash){location.hash=hash;}},localStorage,
  fetch:async()=>({ok:true,json:async()=>({chapters:catalog})})});
 await new Promise(setImmediate);
 return {at,player,location,plays:()=>plays,pref:()=>setting,async end(){player.ended=true;await player.events.ended();}};
}
test('never launches unsolicited playback and advances one chapter from a real ended state',async()=>{
 const s=await screen();
 assert.equal(s.player.src,'/bangtan/clips/CH001.mp4');
 assert.equal(s.plays(),0);
 await s.player.events.ended();assert.equal(s.plays(),0);
 await s.end();assert.equal(s.player.src,'/bangtan/clips/CH002.mp4');
 assert.equal(s.location.hash,'#CH002');assert.equal(s.plays(),1);
 await s.end();assert.equal(s.plays(),1);
 assert.match(s.at('#playback-status').textContent,/Chưa có clip/);
});
test('saved off setting stops advancement; a blocked autoplay leaves next chapter selected',async()=>{
 const s=await screen({setting:'off',blocked:true});
 const toggle=s.at('#clip-autoplay');
 assert.equal(toggle.checked,false);await s.end();assert.equal(s.plays(),0);
 toggle.checked=true;toggle.events.change();assert.equal(s.pref(),'on');
 await s.end();
 assert.equal(s.at('#clip-select').value,'CH002');assert.equal(s.plays(),1);
 assert.match(s.at('#playback-status').textContent,/Bấm Phát/);
});

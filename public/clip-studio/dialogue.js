'use strict';
(()=>{
const marks=Object.freeze({classic:[4,8,10.55,13,17,21.2],oncall:[4,8,10.55,13,17,20.4],pack:[4,8,10.85,13,17,22.04]});
function kind(plan){return plan.scenePack?'pack':plan.theme==='oncall'?'oncall':'classic';}
function cue(plan,index){
 const key=kind(plan), t=marks[key], k=plan.duration/26;
 const speaker=(key==='pack'?[0,1,0,0,1]:[0,1,0,1,0])[index];
 const start=t[index]*k, end=t[index+1]*k;
 return {speaker,start,end,seconds:end-start};
}
function speechWindow(plan,index,seconds){
 const c=cue(plan,index),start=c.start+.08,limit=c.end-.10,available=Math.max(.1,limit-start);
 if(!Number.isFinite(seconds)||seconds<=0)return null;
 const rate=Math.max(1,seconds/available);
 return rate>1.45?null:{start,end:start+seconds/rate,rate};
}
function numbered(files){
 const result=new Map();
 for(const f of files){
  const m=/^(?:thoai[-_ ]?|line[-_ ]?|cue[-_ ]?)?0?([1-5])\.(?:wav|m4a|mp3|ogg|webm|aac|flac)$/i.exec(f.name);
  if(!m||result.has(Number(m[1])-1))throw Error('Dùng các tên 01.wav đến 05.wav (hoặc .m4a, .mp3, .ogg). Không chọn hai tệp cho cùng một câu.');
  result.set(Number(m[1])-1,f);
 }
 return result;
}
function schedule(ctx,destination,plan,buffers,song=null,offset=0){
 const nodes=[], base=ctx.currentTime+.035;
 const cues=buffers.flatMap((buffer,i)=>{
  if(!buffer)return [];
  const c=speechWindow(plan,i,buffer.duration);
  return c?[{...c,buffer}]:[];
 });
 const master=ctx.createDynamicsCompressor();
 master.threshold.value=-12;master.ratio.value=3;master.connect(destination);
 if(song){
  const bed=ctx.createBufferSource(),gain=ctx.createGain();
  bed.buffer=song;bed.loop=true;
  gain.gain.value=cues.length?.24:.60;bed.connect(gain).connect(master);
  bed.start(base,offset%song.duration);nodes.push(bed);
 }
 for(const c of cues){
  if(offset>=c.end)continue;
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  const skip=Math.max(0,offset-c.start);
  source.buffer=c.buffer;source.playbackRate.value=c.rate;gain.gain.value=.93;
  source.connect(gain).connect(master);
  source.start(base+Math.max(0,c.start-offset),skip*c.rate);
  nodes.push(source);
 }
 return {lead:.035,count:cues.length,stop:()=>{
  for(const source of nodes){try{source.stop();}catch{}source.disconnect();}
  master.disconnect();
 }};
}
const api={marks,cue,speechWindow,numbered,schedule};
if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.ClipDialogue=api;
})();

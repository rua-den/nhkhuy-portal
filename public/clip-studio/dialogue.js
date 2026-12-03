'use strict';
(()=>{
const marks=Object.freeze({classic:[4,8,10.55,13,17,21.2],oncall:[4,8,10.55,13,17,20.4],pack:[4,8,10.85,13,17,22.04],gym:[.22,4,8,13,17,21.35]});
function kind(plan){if(plan.visualStyle==='photo-album')return 'gym';return plan.scenePack?'pack':plan.theme==='oncall'?'oncall':'classic';}
function cue(plan,index){
 const key=kind(plan), t=marks[key], k=plan.duration/26;
 const speaker=(key==='gym'?[1,0,1,0,1]:key==='pack'?[0,1,0,0,1]:[0,1,0,1,0])[index];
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
const gymHits=[[3.82,'flip',.28],[6.25,'tap',.44],[9.2,'skid',.34],[12.92,'tap',.26],[22.12,'bell',.23]];
function foley(ctx,type){
 const seconds={flip:.24,tap:.12,skid:.42,bell:.6}[type],rate=ctx.sampleRate,n=Math.floor(rate*seconds);
 const b=ctx.createBuffer(1,n,rate),data=b.getChannelData(0);
 let seed=623198,previous=0;
 for(let i=0;i<n;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const t=i/rate,noise=seed/2147483648-1,high=noise-previous*.82;previous=noise;
  if(type==='tap')data[i]=(.35*high+.75*Math.sin(t*1650*Math.PI*2))*Math.exp(-t*69)*Math.min(1,t*750);
  else if(type==='skid')data[i]=(.20*high+.54*Math.sin((740-740*t)*t*Math.PI*2))*Math.min(1,t*60)*Math.exp(-t*7);
  else if(type==='flip')data[i]=high*.45*Math.sin(Math.PI*t/seconds)**3;
  else data[i]=(.52*Math.sin(2*Math.PI*1044*t)+.24*Math.sin(2*Math.PI*1566*t))*Math.exp(-t*9)*Math.min(1,t*230);
 }
 return b;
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
 if(kind(plan)==='gym')for(const [at,name,volume] of gymHits){
  const when=at*plan.duration/26,buffer=foley(ctx,name),skip=Math.max(0,offset-when);
  if(skip>=buffer.duration)continue;
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;gain.gain.value=volume;
  src.connect(gain).connect(master);src.start(base+Math.max(0,when-offset),skip);nodes.push(src);
 }
 return {lead:.035,count:cues.length,stop:()=>{
  for(const source of nodes){try{source.stop();}catch{}source.disconnect();}
  master.disconnect();
 }};
}
const api={marks,cue,speechWindow,numbered,schedule};
if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.ClipDialogue=api;
})();

'use strict';
(()=>{
const fps=24, maxFile=23_000_000, motions=['in','out','left','right'];
const imageTypes=['image/png','image/jpeg','image/webp'];
const fail=()=>new Error('Gói không hợp lệ. Mở đúng file .xuong.json do Gen Local xuất.');
function word(value,max){
 if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001F]/u.test(value))throw fail();
 return value.trim();
}
function media(value, types, limit){
 if(!value||!types.includes(value.type)||typeof value.bytes!=='string'||!value.bytes||
    value.bytes.length>Math.ceil(limit/3)*4||value.bytes.length%4||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value.bytes))throw fail();
 return {type:value.type,bytes:value.bytes};
}
function validate(input){
 if(!input||input.kind!=='xuong-local-project'||input.version!==1||input.fps!==fps||
    !Array.isArray(input.shots)||input.shots.length<1||input.shots.length>6)throw fail();
 let frames=0, bytes=0;
 const shots=input.shots.map(s=>{
  if(!s||!Number.isInteger(s.frames)||s.frames<24||s.frames>fps*60||!motions.includes(s.motion))throw fail();
  frames+=s.frames;
  const shot={frames:s.frames,label:word(s.label,92),line:word(s.line,208),motion:s.motion,image:media(s.image,imageTypes,6_000_000)};
  if(s.audio!==undefined)shot.audio=media(s.audio,['audio/wav'],3_000_000);
  bytes+=shot.image.bytes.length+(shot.audio?.bytes.length||0);
  return shot;
 });
 if(frames<fps*5||frames>fps*60||bytes>22_000_000)throw fail();
 return {kind:input.kind,version:input.version,fps,title:word(input.title,96),shots};
}
function binary(source){
 const raw=atob(source.bytes),a=Uint8Array.from(raw,c=>c.charCodeAt(0));
 const prefix=raw.slice(0,12);
 const expected=source.type==='image/png'?prefix.startsWith('\x89PNG\r\n\x1a\n'):
  source.type==='image/jpeg'?prefix.startsWith('\xff\xd8\xff'):
  source.type==='image/webp'?prefix.startsWith('RIFF')&&prefix.endsWith('WEBP'):
  prefix.startsWith('RIFF')&&prefix.endsWith('WAVE');
 if(!expected)throw fail();
 return a.buffer;
}
function spans(shots){
 let frames=0;return shots.map(s=>{const start=frames/fps;frames+=s.frames;return {start,end:frames/fps};});
}
function voiceCue(duration,span){
 const start=span.start+.12,available=span.end-start-.10;
 if(!Number.isFinite(duration)||duration<=0||available<=0)return null;
 const rate=Math.max(1,duration/available);
 return rate<=1.55?{start,end:start+duration/rate,rate}:null;
}
if(typeof module==='object'&&module.exports){module.exports={validate,binary,spans,voiceCue};return;}

const $=s=>document.querySelector(s), C=$('canvas'), g=C.getContext('2d',{alpha:false}), W=C.width,H=C.height;
const audioClass=window.AudioContext||window.webkitAudioContext;
const supported=typeof window.MediaRecorder!=='undefined'&&typeof C.captureStream==='function';
const seconds=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const example='Đêm tới, tao và Claude đang làm việc thì phát hiện tài khoản bị trừ $200k nên nhờ Claude rotate key.';
let project=null, images=[], audio=[], intervals=[], duration=0, ctx=null, current=0, preview=null, job=null, fileEpoch=0, videoUrl=null;
function status(id,s,err=false){const el=$(id);el.textContent=s;el.classList.toggle('error',err);}
function save(name,value,type){
 const url=URL.createObjectURL(new Blob([value],{type})), a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
$('#example').onclick=()=>{$('#idea').value=example;$('#idea').focus();};
$('#saveIdea').onclick=()=>{
 const value=$('#idea').value.trim();
 if(!value){status('#loadStatus','Nhập prompt trước khi tải.',true);$('#idea').focus();return;}
 save('prompt.txt',value+'\n','text/plain;charset=UTF-8');
};
function audioContext(){
 if(!audioClass)return null;
 ctx??=new audioClass();return ctx;
}
function active(t){const found=intervals.findIndex(x=>t<x.end);return found===-1?intervals.length-1:found;}
function splitLines(text,width,font){
 g.font=font;const result=[''];
 for(const word of text.split(/\s+/u)){
  const i=result.length-1, test=result[i]?result[i]+' '+word:word;
  if(i<2&&result[i]&&g.measureText(test).width>width)result.push(word);else result[i]=test;
 }
 return result;
}
function text(s,x,y,font,max,color){
 g.font=font;g.fillStyle=color;g.textAlign='center';g.textBaseline='alphabetic';g.fillText(s,x,y,max);
}
function show(t){
 if(!project){g.fillStyle='#15252b';g.fillRect(0,0,W,H);text('Mở gói để xem thử',W/2,H*.5,'700 33px "Noto Sans",sans-serif',600,'#c4e0d6');return;}
 t=Math.max(0,Math.min(duration,t));
 const i=active(t),s=project.shots[i],v=intervals[i],img=images[i],u=Math.min(1,(t-v.start)/(v.end-v.start));
 const e=u*u*(3-2*u);
 const zoom=s.motion==='in'?1.012+.095*e:s.motion==='out'?1.105-.089*e:1.085;
 const z=Math.max(W/img.width,H/img.height)*zoom,dx=img.width*z-W,dy=img.height*z-H;
 const pan=s.motion==='left'?.79-.56*e:s.motion==='right'?.21+.56*e:.5;
 g.drawImage(img,-dx*pan,-dy/2,img.width*z,img.height*z);
 const fade=g.createLinearGradient(0,0,0,270);
 fade.addColorStop(0,'#080e22ad');fade.addColorStop(1,'#10162500');g.fillStyle=fade;g.fillRect(0,0,W,270);
 g.fillStyle='#121d34e8';g.beginPath();g.roundRect(42,64,636,76,12);g.fill();
 text(s.label.toLocaleUpperCase('vi'),W/2,112,'700 32px "Noto Sans",sans-serif',578,'#f2eddf');
 const lines=splitLines(s.line,576,'700 36px "Noto Sans",sans-serif'),height=38+42*lines.length;
 g.fillStyle='#121d34e9';g.beginPath();g.roundRect(45,1113-height,630,height,14);g.fill();
 lines.forEach((line,index)=>text(line,W/2,1122-height+42*(index+1),'700 36px "Noto Sans",sans-serif',573,'#fff6de'));
 $('#seek').value=String(t);$('#time').textContent=seconds(t)+' / '+seconds(duration);
}
function invalidate(){
 $('#download').hidden=true;if(videoUrl){URL.revokeObjectURL(videoUrl);videoUrl=null;}
}
function makeEditor(){
 $('#editor').replaceChildren();
 $('#projectTitle').textContent=project.title;
 $('#editWrap').hidden=false;
 for(const [i,shot] of project.shots.entries()){
  const card=document.createElement('fieldset');card.className='local-shot';
  const head=document.createElement('legend');head.textContent='Cảnh '+(i+1);card.append(head);
  const aux=document.createElement('p');aux.className='status';aux.textContent=shot.audio?'Có thoại âm thanh':'Không có thoại âm thanh';card.append(aux);
  for(const [key,label,max] of [['label','Chữ đầu cảnh',46],['line','Phụ đề',104]]){
   const wrap=document.createElement('label');wrap.textContent=label;
   const field=document.createElement('input');field.maxLength=max;field.value=shot[key];
   field.onchange=()=>{
    const value=field.value.trim();if(!value){field.value=shot[key];return;}
    if(value===shot[key])return;
    pause();shot[key]=value;
    if(key==='line'&&shot.audio){
     delete shot.audio;audio[i]=null;aux.textContent='Phụ đề đã sửa: bỏ thoại âm thanh cũ.';
    }
    invalidate();show(current);
   };
   wrap.append(field);card.append(wrap);
  }
  $('#editor').append(card);
 }
}
async function load(file){
 const token=++fileEpoch;
 if(!file||job)return;
 if(file.size>maxFile){status('#loadStatus','Gói quá 23 MB. Giảm kích thước ảnh, hoặc dùng clip.mp4 đã xuất.',true);return;}
 status('#loadStatus','Đang đọc ảnh và thoại trên máy…');
 let nextImages=[];
 try{
  const next=validate(JSON.parse(await file.text())), nextAudio=[];
  const tc=next.shots.some(x=>x.audio)?audioContext():null;
  if(next.shots.some(x=>x.audio)&&!tc)throw Error('Trình duyệt này không mở được gói có thoại.');
  for(const shot of next.shots){
   const picture=await createImageBitmap(new Blob([binary(shot.image)],{type:shot.image.type}));
   nextImages.push(picture);
   if(picture.width>4096||picture.height>4096||picture.width<16||picture.height<16)throw fail();
   nextAudio.push(shot.audio?await tc.decodeAudioData(binary(shot.audio)):null);
  }
  if(token!==fileEpoch||job)return;
  const nextIntervals=spans(next.shots);
  if(nextAudio.some((x,i)=>x&&!voiceCue(x.duration,nextIntervals[i])))throw Error('Một câu thoại dài hơn cảnh. Sửa và xuất lại gói trên máy.');
  await document.fonts.load('700 36px "Noto Sans"').catch(()=>{});
  if(token!==fileEpoch||job)return;
  pause();invalidate();
  images.forEach(img=>img.close());images=nextImages;nextImages=[];
  project=next;audio=nextAudio;intervals=nextIntervals;duration=intervals.at(-1).end;current=0;
  $('#seek').max=duration;$('#seek').disabled=false;$('#play').disabled=false;$('#export').disabled=!supported;
  makeEditor();show(0);
  status('#loadStatus',next.shots.length+' cảnh · '+seconds(duration)+' · '+nextAudio.filter(Boolean).length+' đoạn thoại. Chưa gửi gì lên VPS.');
  if(!supported)status('#exportStatus','Trình duyệt này chỉ xem thử. Dùng Chrome hoặc Edge để xuất.',true);
 }catch(error){if(token===fileEpoch)status('#loadStatus',error?.message||'Không mở được gói.',true);}
 finally{nextImages.forEach(img=>img.close());}
}
$('#project').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)void load(file);};
$('#saveProject').onclick=()=>{if(project)save('da-sua.xuong.json',JSON.stringify(project),'application/json');};
function mix(offset,dest,base){
 const sources=[];
 for(const [i,b] of audio.entries()){
  if(!b)continue;
  const q=voiceCue(b.duration,intervals[i]);
  if(!q||q.end<=offset)continue;
  const src=ctx.createBufferSource();src.buffer=b;src.playbackRate.value=q.rate;src.connect(dest);
  src.start(base+Math.max(0,q.start-offset),Math.max(0,(offset-q.start)*q.rate));sources.push(src);
 }
 return ()=>{for(const node of sources){try{node.stop();}catch{}node.disconnect();}};
}
function pause(){
 if(preview){cancelAnimationFrame(preview.raf);preview.stop?.();preview=null;}
 $('#play').textContent='▶ Phát';
}
async function play(){
 if(!project||job)return;
 if(preview){pause();return;}
 if(current>=duration-.05)current=0;
 const p=preview={start:0,offset:current,raf:0};
 try{if(audio.some(Boolean)){
  await audioContext().resume();if(preview!==p)return;
  p.stop=mix(p.offset,ctx.destination,ctx.currentTime+.035);p.start=performance.now()+35;
 }else p.start=performance.now();}catch{pause();status('#exportStatus','Không phát được thoại trên trình duyệt này.',true);return;}
 $('#play').textContent='❚❚ Dừng';
 function frame(now){
  if(preview!==p)return;
  current=Math.min(duration,p.offset+Math.max(0,(now-p.start)/1000));show(current);
  if(current>=duration)pause();else p.raf=requestAnimationFrame(frame);
 }
 p.raf=requestAnimationFrame(frame);
}
$('#play').onclick=play;
$('#seek').oninput=e=>{const wasPlaying=Boolean(preview);pause();current=Number(e.target.value);show(current);if(wasPlaying)void play();};
function toggles(on){
 $('.compose').inert=on;$('#play').disabled=on;$('#seek').disabled=on;$('#export').disabled=on;
 $('#progress').hidden=!on;$('#cancel').hidden=!on;
}
function complete(state){
 if(job!==state)return;
 state.stop?.();
 state.stream?.getTracks().forEach(t=>t.stop());
 job=null;toggles(false);current=0;show(0);
 if(state.error){status('#exportStatus',state.error,state.error!=='Đã hủy xuất.');return;}
 const kind=(state.chunks[0]?.type||state.recorder.mimeType).split(';')[0], extension=kind==='video/mp4'?'mp4':'webm';
 const blob=new Blob(state.chunks,{type:kind});
 if(!blob.size){status('#exportStatus','Không nhận được khung hình. Thử Chrome hoặc Edge.',true);return;}
 videoUrl=URL.createObjectURL(blob);const a=$('#download');a.href=videoUrl;a.download='xuong-gen-local.'+extension;a.hidden=false;a.textContent='Tải '+extension.toUpperCase();
 status('#exportStatus','Đã xuất '+extension.toUpperCase()+(state.hasAudio?' có thoại.':' không có thoại.'));
}
function stopExport(error=''){
 const s=job;if(!s||s.stopping)return;s.stopping=true;s.error=error;
 cancelAnimationFrame(s.raf);
 if(s.recorder&&s.recorder.state!=='inactive')s.recorder.stop();else complete(s);
}
$('#cancel').onclick=()=>stopExport('Đã hủy xuất.');
document.addEventListener('visibilitychange',()=>{if(document.hidden&&job)stopExport('Đã dừng vì tab không còn hiển thị.');});
$('#export').onclick=async()=>{
 if(!project||!supported||job)return;
 pause();invalidate();show(0);
 const s=job={chunks:[],raf:0,hasAudio:audio.some(Boolean)};
 toggles(true);$('#progress').value=0;
 status('#exportStatus','Đang xuất. Giữ tab này mở.');
 try{
  if(s.hasAudio)await audioContext().resume();
  if(job!==s)return;
  const stream=s.stream=C.captureStream(fps);
  const dest=s.hasAudio?ctx.createMediaStreamDestination():null;
  if(dest)for(const track of dest.stream.getAudioTracks())stream.addTrack(track);
  const options=s.hasAudio?['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm']:
                           ['video/mp4;codecs=avc1.42001f','video/webm;codecs=vp8','video/webm'];
  for(const mimeType of options)if(MediaRecorder.isTypeSupported(mimeType)){
   try{s.recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:3_000_000});break;}catch{}
  }
  if(!s.recorder){stopExport('Trình duyệt không có codec xuất video phù hợp.');return;}
  s.recorder.ondataavailable=e=>{if(e.data.size)s.chunks.push(e.data);};
  s.recorder.onstop=()=>complete(s);
  s.recorder.onerror=()=>stopExport('Xuất video thất bại.');
  s.recorder.start(500);
  const end=performance.now()+(dest?40:0);
  if(dest)s.stop=mix(0,dest,ctx.currentTime+.04);
  let last=-1;
  function frame(now){
   if(job!==s||s.stopping)return;
   const t=Math.min(duration,Math.max(0,(now-end)/1000)),n=Math.floor(t*fps);
   if(n!==last){show(t);last=n;}
   $('#progress').value=t/duration;
   if(t>=duration)stopExport();else s.raf=requestAnimationFrame(frame);
  }
  s.raf=requestAnimationFrame(frame);
 }catch{if(job===s)stopExport('Không xuất được. Thử lại bằng Chrome hoặc Edge.');}
};
show(0);
})();

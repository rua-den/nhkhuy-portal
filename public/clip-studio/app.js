'use strict';
const $=s=>document.querySelector(s), make=(tag,text)=>Object.assign(document.createElement(tag),text?{textContent:text}:{});
const texts={
 title:'Tiêu đề',tagline:'Dòng mở đầu',ending:'Câu kết',outro:'Dòng dưới câu kết',duration:'Thời lượng (15–40 giây)',
 theme:'Bối cảnh',weather:'Thời tiết',prop:'Đạo cụ cận cảnh',ride:'Di chuyển'};
const options={theme:{mountain:'Đèo núi',coast:'Ven biển',forest:'Rừng',city:'Phố',oncall:'Ca trực đêm'},weather:{fog:'Sương mù',rain:'Mưa',clear:'Trời quang'},prop:{coffee:'Cà phê',map:'Bản đồ',lantern:'Đèn lồng'},ride:{motorbike:'Xe máy',walk:'Đi bộ'}};
const samples={
 moon:'Hai bạn tên Rùa và Nhi cùng bay lên cung trăng, cùng thấy chị Hằng chú thỏ, 25 giây',
 oncall:'Tiêu đề: Nửa đêm, server báo sập\nHai bạn tên Nam và Bình trực đêm. Điện thoại báo server sập, Nam chạy tới máy, Bình thấy ổ đĩa đầy vì log. Đọc lại log, dọn log cũ, khởi động lại và kiểm tra dashboard xanh. 20 giây.\nCâu kết: Server lên. Tao chưa ngủ.',
 mountain:'Làm clip về hai bạn Nam và Bình đi phượt săn mây trên đèo, gặp sương mù, dừng uống cà phê rồi trời quang. 26 giây.',
 forest:'Tiêu đề: Lối nhỏ trong rừng\nHai bạn tên Linh và Mai đi bộ qua rừng gặp mưa, dừng xem bản đồ. 30 giây.\nThoại 2: Khoan, mình vừa đi qua đây rồi mà.\nCâu kết: Chậm mà tới.',
 coast:'Tiêu đề: Gió mặn đầu ngày\nHai bạn tên An và Vy đi xe máy ven biển lúc trời quang. Dừng cà phê ngắm sóng. 24 giây.',
 city:'Tiêu đề: Thành phố chưa ngủ\nHai bạn đi bộ qua phố đêm, trời mưa, trú dưới đèn lồng. 28 giây.\nThoại 4: Chờ mưa ngớt rồi đi tiếp nha.'};
const builtInId='cung-trang',storageKey='nhkhuy.clip-scene-packs.v1';
const packs=[];
try{
 const saved=localStorage.getItem(storageKey);
 if(saved&&saved.length<=192000){
  const parsed=JSON.parse(saved);
  if(Array.isArray(parsed))for(const raw of parsed.slice(0,7))try{
   const pack=ClipScenePacks.validate(raw);
   if(pack.id!==builtInId&&!packs.some(x=>x.id===pack.id))packs.push(pack);
  }catch{ /* An invalid stored pack does not block the studio. */ }
 }
}catch{ /* Private browsing can disable local storage. */ }
let readyToExport=false;
let plan=null, playing=false, raf=0, offset=0, mark=0;
const canvas=$('canvas'), exportButton=$('#export'), cancelButton=$('#cancelExport');
const supported=typeof MediaRecorder!=='undefined'&&typeof canvas.captureStream==='function';
const scoreUrl='./score.ogg', music=new Audio(scoreUrl);
music.preload='auto';music.volume=.60;music.loop=true;
const audioContext=window.AudioContext||window.webkitAudioContext;
let recording=null, videoUrl=null;
function status(selector,text,err=false){const p=$(selector);p.textContent=text;p.classList.toggle('error',err);}
function time(t){return '0:'+String(Math.floor(t)).padStart(2,'0');}
function draw(t){if(!plan)return;t=Math.max(0,Math.min(plan.duration,t));window.render(Math.min(t,plan.duration-1/24));$('#seek').value=t;$('#time').textContent=time(t)+' / '+time(plan.duration);}
function now(){return playing?offset+(performance.now()-mark)/1000:offset;}
function stop(skipTime=false){if(!skipTime)offset=now();playing=false;cancelAnimationFrame(raf);music.pause();$('#play').textContent='▶ Phát';}
function syncAudio(t){if(Number.isFinite(music.duration)){music.currentTime=t%music.duration;music.play().catch(()=>{});}}
function frame(){const t=now();if(t>=plan.duration){offset=plan.duration;stop(true);draw(offset);return;}draw(t);raf=requestAnimationFrame(frame);}
function toggle(){if(!plan)return;if(playing){stop();return;}if(offset>=plan.duration-.05)offset=0;mark=performance.now();playing=true;$('#play').textContent='❚❚ Dừng';syncAudio(offset);frame();}
function setPlanControls(hasPlan) {
 $('#no-preview').hidden=hasPlan;canvas.hidden=!hasPlan;
 for(const el of [$('#play'),$('#seek'),$('#savePlan')])el.disabled=!hasPlan;
 exportButton.disabled=!hasPlan||!readyToExport;
}
function discardPreview() {
 stop(true);offset=0;plan=null;window.setPlan(null);$('#fields').replaceChildren();
 $('#download').hidden=true;status('#exportStatus','');setPlanControls(false);
}
function assign(p){
 stop(true);offset=0;plan=p;window.setPlan(plan);$('#seek').max=plan.duration;
 $('#download').hidden=true;buildFields();setPlanControls(true);draw(0);
}
function showTravelFields(){
 for(const label of document.querySelectorAll('[data-travel]'))label.hidden=plan.theme==='oncall';
}
function update(key,idx,val){if(idx===null)plan[key]=val;else plan[key][idx]=val;window.setPlan(plan);if(key==='duration')$('#seek').max=plan.duration;if(key==='theme')showTravelFields();draw(now());}
function field(key,{idx=null,label=texts[key],wide=false}={}){
 const container=make('label',label);if(wide)container.className='wide';if(key==='prop'||key==='ride')container.dataset.travel='';
 const el=make(options[key]?'select':'input');
 if(options[key])for(const [value,s] of Object.entries(options[key])){const o=make('option',s);o.value=value;el.append(o);}
 if(key==='duration'){el.type='number';el.min=15;el.max=40;el.step=1;}
 else if(!options[key])el.maxLength={title:42,tagline:72,ending:48,outro:75,names:16,stops:31,lines:96}[key];
 el.value=idx===null?plan[key]:plan[key][idx];container.append(el);
 el.addEventListener(key==='duration'?'change':'input',()=>{
  let v=el.value;if(key==='duration'){v=Math.max(15,Math.min(40,Math.round(+v||26)));el.value=v;}
  update(key,idx,v);
 });return container;
}
function buildFields(){
 const root=$('#fields'),main=make('div');root.replaceChildren();main.className='fieldgrid';
 for(const k of (plan.scenePack?['title','tagline','duration']:['title','tagline','theme','weather','prop','ride','duration']))main.append(field(k,{wide:k==='title'||k==='tagline'}));
 if(plan.scenePack){const label=make('p','Gói cảnh: '+plan.scenePack.pack.title);label.className='wide';main.append(label);}
 main.append(field('names',{idx:0,label:'Nhân vật 1'}),field('names',{idx:1,label:'Nhân vật 2'}));
 root.append(main);
 const story=make('details');story.className='linebox';story.append(make('summary','Nhãn cảnh, lời thoại và đoạn kết'));
 const grid=make('div');grid.className='fieldgrid';
 for(let i=0;i<5;i++)grid.append(field('stops',{idx:i,label:'Tên cảnh '+(i+1)}));
 for(let i=0;i<5;i++)grid.append(field('lines',{idx:i,label:['Thoại cảnh 2','Thoại cảnh 3 · câu 1','Thoại cảnh 3 · câu 2','Thoại cảnh 4','Thoại cảnh 5'][i],wide:true}));
 grid.append(field('ending',{wide:true}),field('outro',{wide:true}));story.append(grid);root.append(story);showTravelFields();
}
$('#play').onclick=toggle;
$('#seek').oninput=e=>{if(!plan)return;offset=+e.target.value;mark=performance.now();if(playing)syncAudio(offset);draw(offset);};
document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{$('#prompt').value=samples[b.dataset.example];$('#prompt').focus();});
$('#plan').onclick=()=>{
 const prompt=$('#prompt').value.trim();
 if(!prompt){status('#status','Nhập ý tưởng hoặc chọn một mẫu bên trên.',true);$('#prompt').focus();return;}
 const result=ClipScenePacks.select(prompt,packs);
 if(!result){
  discardPreview();
  status('#status','Chưa có gói cảnh phù hợp. Chọn một prompt mẫu hoặc nạp JSON chứa các cảnh tương ứng. Xưởng không tự đổi qua bối cảnh khác.',true);
  return;
 }
 assign(result.plan);
 status('#status',result.label?'Đã dựng 5 cảnh từ gói '+result.label+'.':'Đã dựng 5 cảnh từ mẫu. Mở mục Chỉnh trước khi xuất để sửa.');
};
$('#savePlan').onclick=()=>{if(!plan)return;const u=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='kich-ban-clip.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);};
$('#loadPlan').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>24000)throw Error('Tệp kịch bản quá dài.');const p=JSON.parse(await f.text());
 if(!p||typeof p!=='object'||typeof p.title!=='string'||!p.title.trim()||!Array.isArray(p.lines)||p.lines.length!==5)throw Error('Dùng tệp JSON đã lưu từ tool.');
 assign(ClipScenePacks.cleanPlan(p));status('#status','Đã mở kịch bản.');}
 catch(x){status('#status',x.message,true);}finally{e.target.value='';}};

function savePacks(){
 try{
  const local=packs.filter(x=>x.id!==builtInId);
  if(local.length)localStorage.setItem(storageKey,JSON.stringify(local));
  else localStorage.removeItem(storageKey);
  return true;
 }catch{return false;}
}
function listPacks(){
 const list=$('#pack-list');
 list.replaceChildren();
 if(!packs.length){list.textContent='Chưa có gói JSON nào.';return;}
 for(const pack of packs){
  const row=make('li');row.append(make('span',pack.title+(pack.id===builtInId?' · có sẵn':'')));
  if(pack.id!==builtInId){
   const remove=make('button','Gỡ');remove.type='button';remove.setAttribute('aria-label','Gỡ '+pack.title);
   remove.onclick=()=>{
    const index=packs.indexOf(pack);if(index>=0)packs.splice(index,1);
    const saved=savePacks();listPacks();
    status('#packStatus',saved?'Đã gỡ '+pack.title+'.':'Đã gỡ trong tab này, nhưng không lưu được thay đổi.',!saved);
   };
   row.append(remove);
  }
  list.append(row);
 }
}
$('#loadPack').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 try{
  if(file.size>24000)throw Error('Gói cảnh vượt quá 24 KB.');
  if(packs.filter(x=>x.id!==builtInId).length>=7)throw Error('Đã nạp đủ 7 gói tùy chỉnh. Gỡ một gói trước khi nạp thêm.');
  const pack=ClipScenePacks.validate(JSON.parse(await file.text()));
  if(packs.some(p=>p.id===pack.id))throw Error('Đã có gói trùng ID. Đổi id trong tệp và thử lại.');
  packs.push(pack);const saved=savePacks();listPacks();
  status('#packStatus','Đã nạp '+pack.title+(saved?'.':', chỉ trong tab này.')+' Thử prompt có: '+pack.keywords.slice(0,3).join(', ')+'.');
 }catch(error){status('#packStatus',error.message,true);}
 finally{event.target.value='';}
};
function chooseMime(audio) {
 const options=audio?[
  'video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2',
  'video/webm;codecs=vp8,opus','video/webm'
 ]:['video/mp4;codecs=avc1.42001f','video/mp4;codecs=avc1','video/webm;codecs=vp8','video/webm'];
 return options.filter(type=>MediaRecorder.isTypeSupported(type));
}
function setRecordingUI(active) {
 $('.compose').inert=active;
 for(const control of [exportButton,$('#play'),$('#seek')])control.disabled=active;
 cancelButton.hidden=!active;
 $('#progress').hidden=!active;
}
function stopRecording(error='') {
 const state=recording;
 if(!state||state.stopping)return;
 state.stopping=true;state.error=error;
 cancelAnimationFrame(state.raf);
 state.abort.abort();
 if(state.recorder&&state.recorder.state!=='inactive') state.recorder.stop();
 else finish(state);
}
function finish(state) {
 if(recording!==state)return;
 for(const track of state.stream?.getTracks()??[])track.stop();
 if(state.audio?.state!=='closed')void state.audio?.close().catch(()=>{});
 recording=null;
 setRecordingUI(false);
 draw(0);
 if(state.error){ status('#exportStatus',state.error,state.error!=='Đã hủy xuất video.');return; }
 const kind=(state.chunks.find(chunk=>chunk.type)?.type||state.recorder.mimeType).split(';')[0];
 const blob=new Blob(state.chunks,{type:kind});
 if(!blob.size){status('#exportStatus','Không nhận được khung hình từ trình duyệt. Thử Chrome hoặc Edge.',true);return;}
 const extension=kind==='video/mp4'?'mp4':'webm';
 const link=$('#download');
 if(videoUrl)URL.revokeObjectURL(videoUrl);
 videoUrl=URL.createObjectURL(blob);link.href=videoUrl;link.download='xuong-clip-2d.'+extension;link.textContent='Tải '+extension.toUpperCase();link.hidden=false;
 status('#exportStatus','Đã xuất '+extension.toUpperCase()+(state.hasAudio?' có nhạc nền.':' không có nhạc nền.'));
}
cancelButton.onclick=()=>stopRecording('Đã hủy xuất video.');
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&recording)stopRecording('Đã dừng vì tab bị ẩn. Giữ tab này mở khi xuất.');
});
exportButton.onclick=async()=>{
 if(!plan||!supported||recording)return;
 stop(true);offset=0;draw(0);
 const state=recording={abort:new AbortController(),chunks:[],raf:0,stopping:false};
 setRecordingUI(true);cancelButton.focus();
 $('#download').hidden=true;$('#progress').value=0;
 try{
  status('#exportStatus','Đang chuẩn bị. Giữ tab này mở đến khi xuất xong.');
  let song, destination;
  if(audioContext){
   try {
    state.audio=new audioContext();
    await state.audio.resume();
    const file=await fetch(scoreUrl,{signal:AbortSignal.any([state.abort.signal,AbortSignal.timeout(5000)])});
    if(file.ok)song=await state.audio.decodeAudioData(await file.arrayBuffer());
    if(song&&recording===state){destination=state.audio.createMediaStreamDestination();}
   } catch { /* Keep a usable silent export if the audio codec is unavailable. */ }
  }
  if(recording!==state||state.stopping)return;
  state.stream=canvas.captureStream(24);
  if(destination)for(const track of destination.stream.getAudioTracks())state.stream.addTrack(track);
  for(const mimeType of chooseMime(Boolean(destination))){
   try{
    state.recorder=new MediaRecorder(state.stream,{mimeType,videoBitsPerSecond:3_000_000,audioBitsPerSecond:96_000});
    break;
   }catch{ /* Try the next supported container. */ }
  }
  if(!state.recorder){stopRecording('Trình duyệt này không xuất được video. Thử Chrome hoặc Edge.');return;}
  state.recorder.ondataavailable=event=>{if(event.data.size)state.chunks.push(event.data);};
  state.recorder.onstop=()=>finish(state);
  state.recorder.onerror=()=>{if(state.stopping)return;stopRecording('Xuất thất bại. Thử lại hoặc giảm thời lượng clip.');};
  state.recorder.start(500);
  if(destination){
   const source=state.audio.createBufferSource(),gain=state.audio.createGain();
   source.buffer=song;source.loop=true;gain.gain.value=.60;source.connect(gain).connect(destination);source.start();state.hasAudio=true;
  }
  const start=performance.now(), duration=plan.duration;
  let lastFrame=0, lastSecond=-1;
  function record(timestamp){
   if(state.stopping)return;
   const t=Math.max(0,Math.min(duration,(timestamp-start)/1000)),frameNumber=Math.floor(Math.max(0,t)*24);
   if(frameNumber!==lastFrame){draw(frameNumber/24);lastFrame=frameNumber;}
   const second=Math.floor(t);
   if(second!==lastSecond){status('#exportStatus','Đang xuất '+second+' / '+duration+' giây. Giữ tab này mở.');lastSecond=second;}
   $('#progress').value=t/duration;
   if(t>=duration)stopRecording();else state.raf=requestAnimationFrame(record);
  }
  state.raf=requestAnimationFrame(record);
 }catch{
  if(recording===state)stopRecording('Không thể bắt đầu xuất video. Thử lại bằng Chrome hoặc Edge.');
 }
};
const builtInPack=fetch('./packs/cung-trang.json',{signal:AbortSignal.timeout(6000)})
 .then(r=>{if(!r.ok)throw Error();return r.json();})
 .then(x=>{const pack=ClipScenePacks.validate(x);if(!packs.some(p=>p.id===pack.id))packs.unshift(pack);})
 .catch(()=>status('#packStatus','Không tải được gói Cung Trăng. Có thể nạp gói JSON thủ công.',true));
Promise.all([builtInPack,document.fonts.load('700 26px "Noto Sans"').catch(()=>{}),document.fonts.load('700 36px "Noto Serif"').catch(()=>{})])
 .then(()=>{
  listPacks();
  readyToExport=supported&&chooseMime(false).length>0;
  $('#plan').disabled=false;
  $('#prompt').value=samples.oncall;assign(ClipPlanner.rule(samples.oncall));
  if(readyToExport&&chooseMime(true)[0]?.startsWith('video/mp4'))exportButton.textContent='Xuất video (ưu tiên MP4)';
  if(!readyToExport)status('#exportStatus','Trình duyệt này chỉ hỗ trợ xem thử. Dùng Chrome hoặc Edge để xuất video.',true);
 });

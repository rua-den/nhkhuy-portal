'use strict';
const $=s=>document.querySelector(s), make=(tag,text)=>Object.assign(document.createElement(tag),text?{textContent:text}:{});
const texts={
 title:'Tiêu đề',tagline:'Dòng mở đầu',ending:'Câu kết',outro:'Dòng dưới câu kết',duration:'Thời lượng (15–40 giây)',
 theme:'Bối cảnh',weather:'Thời tiết',prop:'Đạo cụ cận cảnh',ride:'Di chuyển'};
const options={theme:{mountain:'Đèo núi',coast:'Ven biển',forest:'Rừng',city:'Phố',oncall:'Ca trực đêm'},weather:{fog:'Sương mù',rain:'Mưa',clear:'Trời quang'},prop:{coffee:'Cà phê',map:'Bản đồ',lantern:'Đèn lồng'},ride:{motorbike:'Xe máy',walk:'Đi bộ'}};
const samples={
 gym:'Hai bạn tên Khít và Khỉ chơi cầu lông. Cầu cuối, Khỉ bỏ điểm để đỡ Khít khỏi ngã vào ghế. 25 giây.',
 moon:'Hai bạn tên Rùa và Nhi cùng bay lên cung trăng, cùng thấy chị Hằng chú thỏ, 25 giây',
 oncall:'Tiêu đề: Nửa đêm, server báo sập\nHai bạn tên Nam và Bình trực đêm. Điện thoại báo server sập, Nam chạy tới máy, Bình thấy ổ đĩa đầy vì log. Đọc lại log, dọn log cũ, khởi động lại và kiểm tra dashboard xanh. 20 giây.\nCâu kết: Server lên. Tao chưa ngủ.',
 mountain:'Làm clip về hai bạn Nam và Bình đi phượt săn mây trên đèo, gặp sương mù, dừng uống cà phê rồi trời quang. 26 giây.',
 forest:'Tiêu đề: Lối nhỏ trong rừng\nHai bạn tên Linh và Mai đi bộ qua rừng gặp mưa, dừng xem bản đồ. 30 giây.\nThoại 2: Khoan, mình vừa đi qua đây rồi mà.\nCâu kết: Chậm mà tới.',
 coast:'Tiêu đề: Gió mặn đầu ngày\nHai bạn tên An và Vy đi xe máy ven biển lúc trời quang. Dừng cà phê ngắm sóng. 24 giây.',
 city:'Tiêu đề: Thành phố chưa ngủ\nHai bạn đi bộ qua phố đêm, trời mưa, trú dưới đèn lồng. 28 giây.\nThoại 4: Chờ mưa ngớt rồi đi tiếp nha.'};
const builtInId='cung-trang',gymId='khit-khi',isBuiltIn=id=>id===builtInId||id===gymId,storageKey='nhkhuy.clip-scene-packs.v1';
const packs=[];
try{
 const saved=localStorage.getItem(storageKey);
 if(saved&&saved.length<=192000){
  const parsed=JSON.parse(saved);
  if(Array.isArray(parsed))for(const raw of parsed.slice(0,7))try{
   const pack=ClipScenePacks.validate(raw);
   if(!isBuiltIn(pack.id)&&!packs.some(x=>x.id===pack.id))packs.push(pack);
  }catch{ /* An invalid stored pack does not block the studio. */ }
 }
}catch{ /* Private browsing can disable local storage. */ }
let readyToExport=false,albumReady=false;
let plan=null, playing=false, raf=0, offset=0, mark=0;
const canvas=$('canvas'), exportButton=$('#export'), cancelButton=$('#cancelExport');
const supported=typeof MediaRecorder!=='undefined'&&typeof canvas.captureStream==='function';
const scoreUrl='./score.ogg', music=new Audio(scoreUrl);
music.preload='auto';music.volume=.60;music.loop=true;
const audioContext=window.AudioContext||window.webkitAudioContext;
let recording=null, videoUrl=null;
function status(selector,text,err=false){const p=$(selector);p.textContent=text;p.classList.toggle('error',err);}
const voiceButtons=$('#voiceRows'), voices=Array(5).fill(null);
let voiceContext,previewMix,mic=null;
function stopPreviewMix(){previewMix?.stop();previewMix=null;}
function renderVoiceRows(){
 voiceButtons.replaceChildren();
 $('#dialogue-tools').hidden=!plan;
 $('#styleWrap').hidden=!plan?.scenePack||plan.visualStyle==='photo-album';
 if(plan)$('#visualStyle').value=plan.visualStyle||'';
 if(!plan)return;
 const sample=sampleForPlan();
 $('#sampleVoices').hidden=!sample;
 if(sample)$('#sampleVoices').textContent=sample==='gym'?'Nạp thoại mẫu Cầu cuối':'Nạp thoại mẫu Cung Trăng';
 for(let i=0;i<5;i++){
  const cue=ClipDialogue.cue(plan,i),row=make('div'),name=plan.names[cue.speaker],entry=voices[i];
  row.className='voice-row';
  const label=make('strong',name+': '+plan.lines[i]);label.className='voice-line';
  const fit=entry&&ClipDialogue.speechWindow(plan,i,entry.buffer.duration);
  const info=make('p',cue.start.toFixed(1)+'–'+cue.end.toFixed(1)+' giây'+(entry?(fit?' · Có thoại':' · Quá dài, cần thu ngắn lại'):' · Chưa có tiếng'));
  info.className='voice-window';
  const tools=make('div');tools.className='row';
  const input=make('input');input.type='file';input.accept='audio/*,.ogg,.webm,.m4a';input.setAttribute('aria-label','Nạp tiếng cho câu '+(i+1));
  const upload=make('label','Nạp tiếng');upload.className='upload';upload.append(input);
  input.onchange=()=>{const file=input.files[0];if(file)void setVoices(new Map([[i,file]]));};
  tools.append(upload);
  if(navigator.mediaDevices?.getUserMedia&&typeof MediaRecorder!=='undefined'){
   const button=make('button',mic?.index===i?'Dừng thu':'Thu mic');button.type='button';
   button.disabled=Boolean(mic&&mic.index!==i);
   button.setAttribute('aria-label',(mic?.index===i?'Dừng thu':'Thu mic')+' câu '+(i+1));
   button.onclick=()=>mic?.index===i?finishMic():void startMic(i);tools.append(button);
  }
  if(entry){
   const listen=make('button','Nghe câu');listen.type='button';
   listen.onclick=async()=>{stop();stopPreviewMix();try{
    const ctx=await getVoiceContext(),source=ctx.createBufferSource();
    source.buffer=entry.buffer;source.connect(ctx.destination);source.start();
    previewMix={stop:()=>{try{source.stop();}catch{}source.disconnect();}};
   }catch{status('#voiceStatus','Không phát được âm thanh.',true);}};
   const remove=make('button','Bỏ tiếng');remove.type='button';remove.onclick=()=>{stop();voices[i]=null;renderVoiceRows();};
   tools.append(listen,remove);
  }
  row.append(label,info,tools);voiceButtons.append(row);
 }
}
$('#visualStyle').onchange=event=>{
 if(!plan?.scenePack||plan.visualStyle==='photo-album')return;
 if(Object.hasOwn(ClipScenePacks.visualStyles,event.target.value))plan.visualStyle=event.target.value;else delete plan.visualStyle;
 window.setPlan(plan);draw(now());
};
function sampleForPlan(){
 const s=plan?.scenePack, id=s?.pack.id;
 const expected=id===gymId?'cau-cuoi':id===builtInId?'gap-chi-hang':null;
 const script=expected&&s.storyId===expected?packs.find(p=>p.id===id)?.stories[0]:null;
 return script&&plan.lines.every((line,i)=>line===script.lines[i])?(id===gymId?'gym':'moon'):null;
}
async function getVoiceContext(){
 if(!audioContext)throw Error('Trình duyệt chưa hỗ trợ lồng tiếng. Thử Chrome hoặc Edge.');
 voiceContext??=new audioContext();
 await voiceContext.resume();return voiceContext;
}
async function setVoices(files){
 if(!plan||mic||recording)return;
 const previous=plan, revision=plan.lines.slice(), pending=[];
 try{
  const ctx=await getVoiceContext();
  for(const [i,file] of files){
   if(file.size>6*1024*1024)throw Error('Mỗi tệp thoại tối đa 6 MB.');
   let buffer;
   try{buffer=await ctx.decodeAudioData(await file.arrayBuffer());}
   catch{throw Error('Không đọc được âm thanh ở câu '+(i+1)+'. Thử tệp WAV hoặc MP3.');}
   if(!ClipDialogue.speechWindow(previous,i,buffer.duration))
    throw Error('Tiếng câu '+(i+1)+' quá dài so với phụ đề. Thu ngắn lại hoặc tăng thời lượng clip.');
   pending.push([i,buffer]);
  }
  if(plan!==previous||revision.some((line,i)=>line!==plan.lines[i])||recording)return;
  stop();for(const [i,buffer] of pending)voices[i]={buffer};renderVoiceRows();
  status('#voiceStatus','Đã gắn '+pending.length+' câu thoại. Bấm Phát để nghe cùng clip.');
 }catch(error){if(plan===previous)status('#voiceStatus',error.message,true);}
}
$('#loadVoices').onchange=event=>{
 const files=[...event.target.files];
 event.target.value='';
 if(files.length)try{void setVoices(ClipDialogue.numbered(files));}catch(error){status('#voiceStatus',error.message,true);}
};
$('#sampleVoices').onclick=async()=>{
 const sample=sampleForPlan();if(!sample||mic||recording)return;
 const previous=plan;
 status('#voiceStatus','Đang tải 5 câu mẫu…');
 try{
  const files=await Promise.all(Array.from({length:5},async(_,i)=>{
   const r=await fetch('./voices/'+sample+'-0'+(i+1)+'.ogg',{signal:AbortSignal.timeout(5000)});
   if(!r.ok)throw Error();return [i,await r.blob()];
  }));
  if(plan===previous&&sampleForPlan()===sample)await setVoices(new Map(files));
 }catch{if(plan===previous)status('#voiceStatus','Không tải được thoại mẫu.',true);}
};
function finishMic(){
 if(!mic)return;
 if(mic.recorder?.state==='recording')mic.recorder.stop();
 else{const old=mic;mic=null;clearTimeout(old.timer);old.stream?.getTracks().forEach(t=>t.stop());renderVoiceRows();}
}
async function startMic(index){
 if(mic||!plan||recording)return;
 stop();
 const current={index,plan,text:plan.lines[index],chunks:[]};mic=current;renderVoiceRows();
 status('#voiceStatus','Đang chờ quyền microphone…');
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
  if(mic!==current){stream.getTracks().forEach(t=>t.stop());return;}
  current.stream=stream;
  const rec=current.recorder=new MediaRecorder(stream);
  rec.ondataavailable=e=>{if(e.data.size)current.chunks.push(e.data);};
  rec.onerror=()=>{if(current===mic){finishMic();status('#voiceStatus','Thu thất bại. Có thể nạp tệp âm thanh.',true);}};
  rec.onstop=()=>{
   clearTimeout(current.timer);stream.getTracks().forEach(t=>t.stop());
   if(mic!==current)return;
   mic=null;renderVoiceRows();
   if(plan===current.plan&&plan.lines[index]===current.text&&current.chunks.length)
    void setVoices(new Map([[index,new Blob(current.chunks,{type:rec.mimeType})]]));
  };
  rec.start();
  status('#voiceStatus','Đang thu câu '+(index+1)+'. Bấm Dừng thu khi đọc xong.');
  current.timer=setTimeout(finishMic,Math.max(.6,(ClipDialogue.cue(plan,index).seconds-.22)*1.36)*1000);
 }catch{
  if(mic===current){finishMic();status('#voiceStatus','Không mở được mic. Cho phép microphone hoặc nạp WAV/MP3.',true);}
 }
}
function resetVoices(){
 if(mic){
  const old=mic;mic=null;
  clearTimeout(old.timer);
  if(old.recorder?.state==='recording')old.recorder.stop();
  old.stream?.getTracks().forEach(t=>t.stop());
 }
 voices.fill(null);status('#voiceStatus','');
}
function time(t){return '0:'+String(Math.floor(t)).padStart(2,'0');}
function draw(t){if(!plan)return;t=Math.max(0,Math.min(plan.duration,t));window.render(Math.min(t,plan.duration-1/24));$('#seek').value=t;$('#time').textContent=time(t)+' / '+time(plan.duration);}
function now(){return playing?offset+(performance.now()-mark)/1000:offset;}
function stop(skipTime=false){if(!skipTime)offset=now();playing=false;cancelAnimationFrame(raf);music.pause();stopPreviewMix();$('#play').textContent='▶ Phát';}
let playGeneration=0;
function syncAudio(t){
 const token=++playGeneration;stopPreviewMix();music.pause();
 const hasVoice=voices.some(Boolean);
 if(Number.isFinite(music.duration)){music.volume=hasVoice?.24:.60;music.currentTime=t%music.duration;music.play().catch(()=>{});}
 if(hasVoice||plan.visualStyle==='photo-album')void getVoiceContext().then(ctx=>{
  if(playing&&playGeneration===token)previewMix=ClipDialogue.schedule(ctx,ctx.destination,plan,voices.map(x=>x?.buffer),null,now());
 }).catch(()=>{});
}
function frame(){const t=now();if(t>=plan.duration){offset=plan.duration;stop(true);draw(offset);return;}draw(t);raf=requestAnimationFrame(frame);}
function toggle(){if(!plan||mic)return;if(playing){stop();return;}if(offset>=plan.duration-.05)offset=0;mark=performance.now();playing=true;$('#play').textContent='❚❚ Dừng';syncAudio(offset);frame();}
function setPlanControls(hasPlan) {
 $('#no-preview').hidden=hasPlan;canvas.hidden=!hasPlan;
 for(const el of [$('#play'),$('#seek'),$('#savePlan')])el.disabled=!hasPlan;
 exportButton.disabled=!hasPlan||!readyToExport||(plan.visualStyle==='photo-album'&&!albumReady);
}
function discardPreview() {
 stop(true);resetVoices();offset=0;plan=null;window.setPlan(null);renderVoiceRows();$('#fields').replaceChildren();
 $('#download').hidden=true;status('#exportStatus','');setPlanControls(false);
}
function assign(p){
 stop(true);resetVoices();offset=0;plan=p;window.setPlan(plan);$('#seek').max=plan.duration;
 $('#download').hidden=true;buildFields();renderVoiceRows();setPlanControls(true);draw(0);
}
function showTravelFields(){
 for(const label of document.querySelectorAll('[data-travel]'))label.hidden=plan.theme==='oncall';
}
function update(key,idx,val){
 if(key==='lines'&&plan.lines[idx]!==val&&voices[idx]){
  stop();voices[idx]=null;status('#voiceStatus','Câu đã sửa; nạp hoặc thu lại tiếng cho câu đó.');
 }
 if(idx===null)plan[key]=val;else plan[key][idx]=val;
 window.setPlan(plan);
 if(key==='duration')$('#seek').max=plan.duration;
 if(key==='theme')showTravelFields();
 if(['duration','theme','lines','names'].includes(key))renderVoiceRows();
 draw(now());
}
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
 for(let i=0;i<5;i++)grid.append(field('lines',{idx:i,label:(plan.visualStyle==='photo-album'?['Thoại cảnh 1','Thoại cảnh 2','Thoại cảnh 3','Thoại cảnh 4','Thoại cảnh 5']:['Thoại cảnh 2','Thoại cảnh 3 · câu 1','Thoại cảnh 3 · câu 2','Thoại cảnh 4','Thoại cảnh 5'])[i],wide:true}));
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
 const style=result.plan.visualStyle?ClipScenePacks.visualStyles[result.plan.visualStyle]:null;
 if(result.plan.visualStyle==='photo-album'&&!albumReady){status('#status','Đã khớp kịch bản nhưng chưa tải đủ ảnh. Tải lại trang trước khi xuất.',true);return;}
 status('#status',result.label?'Đã dựng 5 cảnh từ gói '+result.label+(style?' · '+style:'')+'.':
  result.styleUnavailable?'Đã dùng mẫu hiện có. Kiểu hình được yêu cầu hiện chỉ có ở gói Cung Trăng.':'Đã dựng 5 cảnh từ mẫu. Mở mục Chỉnh trước khi xuất để sửa.');
};
$('#savePlan').onclick=()=>{if(!plan)return;const u=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='kich-ban-clip.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);};
$('#loadPlan').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>24000)throw Error('Tệp kịch bản quá dài.');const p=JSON.parse(await f.text());
 if(!p||typeof p!=='object'||typeof p.title!=='string'||!p.title.trim()||!Array.isArray(p.lines)||p.lines.length!==5)throw Error('Dùng tệp JSON đã lưu từ tool.');
 assign(ClipScenePacks.cleanPlan(p));status('#status','Đã mở kịch bản.');}
 catch(x){status('#status',x.message,true);}finally{e.target.value='';}};

function savePacks(){
 try{
  const local=packs.filter(x=>!isBuiltIn(x.id));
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
  const row=make('li');row.append(make('span',pack.title+(isBuiltIn(pack.id)?' · có sẵn':'')));
  if(!isBuiltIn(pack.id)){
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
  if(packs.filter(x=>!isBuiltIn(x.id)).length>=7)throw Error('Đã nạp đủ 7 gói tùy chỉnh. Gỡ một gói trước khi nạp thêm.');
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
 status('#exportStatus','Đã xuất '+extension.toUpperCase()+(state.voiceCount?' có '+state.voiceCount+' câu thoại.':state.hasMusic?' có nhạc nền, chưa gắn thoại.':' không có nhạc nền hoặc thoại.'));
}
cancelButton.onclick=()=>stopRecording('Đã hủy xuất video.');
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&recording)stopRecording('Đã dừng vì tab bị ẩn. Giữ tab này mở khi xuất.');
});
exportButton.onclick=async()=>{
 if(!plan||!supported||recording||mic||(plan.visualStyle==='photo-album'&&!albumReady))return;
 const voiceBuffers=voices.map(e=>e?.buffer);
 const bad=voiceBuffers.findIndex((buffer,i)=>buffer&&!ClipDialogue.speechWindow(plan,i,buffer.duration));
 if(bad!==-1){status('#exportStatus','Câu '+(bad+1)+' quá dài. Tăng thời lượng clip hoặc thu câu ngắn hơn.',true);return;}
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

   } catch { /* Keep a usable silent export if the audio codec is unavailable. */ }
  }
  if(recording!==state||state.stopping)return;
  if((song||voiceBuffers.some(Boolean)||plan.visualStyle==='photo-album')&&state.audio?.state==='running')destination=state.audio.createMediaStreamDestination();
  if(voiceBuffers.some(Boolean)&&!destination){stopRecording('Không mở được bộ trộn thoại. Thử tải lại trang.');return;}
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
  const mix=destination?ClipDialogue.schedule(state.audio,destination,plan,voiceBuffers,song):null;
  state.voiceCount=mix?.count||0;state.hasMusic=Boolean(mix&&song);
  const start=performance.now()+(mix?.lead||0)*1000,duration=plan.duration;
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
const builtInPack=file=>fetch('./packs/'+file+'.json',{signal:AbortSignal.timeout(6000)})
 .then(r=>{if(!r.ok)throw Error();return r.json();})
 .then(x=>{const pack=ClipScenePacks.validate(x);if(!packs.some(p=>p.id===pack.id))packs.unshift(pack);})
 .catch(()=>status('#packStatus','Không tải được gói sẵn. Có thể nạp gói JSON thủ công.',true));
const loadPhotos=window.loadAlbum().then(()=>{albumReady=true;}).catch(()=>{albumReady=false;});
Promise.all([builtInPack('cung-trang'),builtInPack('khit-khi'),loadPhotos,document.fonts.load('700 26px "Noto Sans"').catch(()=>{}),document.fonts.load('700 36px "Noto Serif"').catch(()=>{})])
 .then(()=>{
  listPacks();
  readyToExport=supported&&chooseMime(false).length>0;
  $('#plan').disabled=false;
  $('#prompt').value=samples.oncall;assign(ClipPlanner.rule(samples.oncall));
  if(readyToExport&&chooseMime(true)[0]?.startsWith('video/mp4'))exportButton.textContent='Xuất video (ưu tiên MP4)';
  if(!readyToExport)status('#exportStatus','Trình duyệt này chỉ hỗ trợ xem thử. Dùng Chrome hoặc Edge để xuất video.',true);
 });

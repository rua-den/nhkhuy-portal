'use strict';
const chapterSelect=document.querySelector('#clip-select');
const player=document.querySelector('#clip-player');
const watch=document.querySelector('#watch-controls');
const catalogStatus=document.querySelector('#catalog-status');
const form=document.querySelector('#clip-upload');
const uploadStatus=document.querySelector('#upload-status');
const autoplay=document.querySelector('#clip-autoplay');
const playbackStatus=document.querySelector('#playback-status');
const autoplayPref='bangtan.autoNext';
let chapters=[];
let loadId=0;
try{autoplay.checked=localStorage.getItem(autoplayPref)!=='off';}catch{}
autoplay.addEventListener('change',()=>{
 playbackStatus.textContent='';
 try{localStorage.setItem(autoplayPref,autoplay.checked?'on':'off');}catch{}
});
function selectClip(id){
 loadId++;
 playbackStatus.textContent='';
 player.pause();
 player.src='/bangtan/clips/'+id+'.mp4';
 player.setAttribute('aria-label','Clip chương '+Number(id.slice(2)));
 player.load();
}
async function reload(preferred){
 const response=await fetch('/api/bangtan/clips');
 if(!response.ok)throw new Error('Không tải được danh sách clip. Thử đăng nhập lại.');
 ({chapters}=await response.json());
 if(!chapters.length){catalogStatus.textContent='Chưa có clip hoàn chỉnh. Clip sẽ hiện ở đây sau khi nạp.';watch.hidden=true;return;}
 chapterSelect.replaceChildren(...chapters.map(id=>{
  const row=document.createElement('option');row.value=id;row.textContent='Chương '+Number(id.slice(2));return row;
 }));
 chapterSelect.value=chapters.includes(preferred)?preferred:chapters[0];
 selectClip(chapterSelect.value);
 catalogStatus.hidden=true;watch.hidden=false;
}
chapterSelect.addEventListener('change',()=>{
 history.replaceState(null,'','#'+chapterSelect.value);
 selectClip(chapterSelect.value);
});
player.addEventListener('play',()=>{playbackStatus.textContent='';});
player.addEventListener('ended',async ()=>{
 if(!autoplay.checked||!player.ended)return;
 const current=chapterSelect.value;
 const next='CH'+String(Number(current.slice(2))+1).padStart(3,'0');
 if(!chapters.includes(next)){
  playbackStatus.textContent='Chưa có clip cho chương kế tiếp.';
  return;
 }
 chapterSelect.value=next;
 history.replaceState(null,'','#'+next);
 selectClip(next);
 const requested=loadId;
 try{await player.play();}
 catch{
  if(requested===loadId)playbackStatus.textContent='Bấm Phát để nghe tiếp chương '+Number(next.slice(2))+'.';
 }
});
form.addEventListener('submit',async event=>{
 event.preventDefault();
 if(batchRunning)return;
 const file=document.querySelector('#clip-file').files[0];
 if(!file||!form.reportValidity())return;
 const id='CH'+String(Number(document.querySelector('#clip-chapter').value)).padStart(3,'0');
 const submit=form.querySelector('button');submit.disabled=true;uploadStatus.textContent='Đang nạp '+id+' vào kho riêng…';
 try{
  if(file.size>80*1024*1024)throw new Error('Clip vượt giới hạn 80 MiB.');
  const me=await fetch('/api/auth/me');if(!me.ok)throw new Error('Phiên đăng nhập đã hết.');
  const {csrfToken}=await me.json();
  const res=await fetch('/api/bangtan/clips/'+id,{method:'PUT',headers:{'Content-Type':'video/mp4','X-CSRF-Token':csrfToken},body:file});
  if(!res.ok){
   const result=await res.json().catch(()=>({}));
   throw new Error(result.error||'Không nạp được clip.');
  }
  history.replaceState(null,'','#'+id);
  uploadStatus.textContent='Đã nạp '+id+'.';
  try{await reload(id);}catch{uploadStatus.textContent+=' Tải lại trang để xem clip.';}
 }catch(error){uploadStatus.textContent=error.message||'Không nạp được clip.';}
 finally{submit.disabled=false;}
});
reload(location.hash.slice(1)).catch(error=>{catalogStatus.textContent=error.message;});

// One bounded chunk at a time; the source File stays in the owner's browser.
// No file, token, or hash manifest is persisted in localStorage.
const batchForm=document.querySelector('#clip-batch');
const batchStatus=document.querySelector('#batch-status');
const batchProgress=document.querySelector('#batch-progress');
const batchPause=document.querySelector('#batch-pause');
const batchStorage=document.querySelector('#batch-storage');
let batchRunning=false,batchStop=false;
function chapterFromFilename(name){
 const m=/^(?:Bangtan-)?CH(\d{3})(?:-[^.]+)?\.mp4$/i.exec(name);
 if(!m||Number(m[1])<1||Number(m[1])>212)return null;
 return 'CH'+m[1];
}
async function requestResult(url,options){
 const response=await fetch(url,options);
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw Object.assign(new Error(response.status===401||response.status===403?'Phiên đăng nhập thay đổi. Đăng nhập lại và chọn cùng tệp để tiếp tục.':result.error||'Không kết nối được kho clip.'),{status:response.status});
 return result;
}
async function csrfForBatch(){
 const me=await requestResult('/api/auth/me');
 if(typeof me.csrfToken!=='string')throw new Error('Phiên đăng nhập không hợp lệ.');
 return me.csrfToken;
}
function hexDigest(buffer){return Array.from(new Uint8Array(buffer),v=>v.toString(16).padStart(2,'0')).join('');}
async function uploadBatchFile(file,id,token,restart,onProgress){
 if(file.size<1||file.size>80*1024*1024)throw new Error(id+': clip phải có dung lượng từ 1 byte đến 80 MiB.');
 const digest=hexDigest(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
 const url='/api/bangtan/clips/'+id+'/resume';
 const headers={'X-CSRF-Token':token};
 const sync=()=>requestResult(url,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({size:file.size,sha256:digest,restart})});
 let state=await sync(),failures=0;
 while(state.state==='partial'){
  if(batchStop)return 'paused';
  if(!Number.isSafeInteger(state.offset)||state.offset<0||state.offset>=file.size||!Number.isSafeInteger(state.chunkSize)||state.chunkSize<1||state.chunkSize>2*1024*1024)
   throw new Error('Máy chủ trả về vị trí nạp không hợp lệ.');
  onProgress(state.offset);
  try{
   state=await requestResult(url,{method:'PUT',headers:{...headers,'Content-Type':'application/octet-stream','Upload-Offset':String(state.offset),'Upload-SHA256':digest},body:file.slice(state.offset,state.offset+state.chunkSize)});
   failures=0;
  }catch(error){
   if([400,401,403,404,411,413,415,507].includes(error.status)||++failures>3)throw error;
   // A lost response may still mean a committed chunk. Recheck offset;
   // never assume the network request failed before the commit.
   await new Promise(resolve=>setTimeout(resolve,failures*750));
   state=await sync();
  }
 }
 if(!['existing','complete'].includes(state.state))throw new Error('Máy chủ không xác nhận clip.');
 if(state.state==='complete'&&(state.sha256!==digest||state.bytes!==file.size))throw new Error('Biên nhận clip không khớp.');
 onProgress(file.size);return state.state;
}
batchPause.addEventListener('click',()=>{batchStop=true;batchStatus.textContent='Đang tạm dừng sau phần hiện tại…';});
batchForm.addEventListener('submit',async event=>{
 event.preventDefault();if(batchRunning||!batchForm.reportValidity())return;
 const files=Array.from(document.querySelector('#batch-files').files),list=[],seen=new Set();
 for(const file of files){
  const id=chapterFromFilename(file.name);
  if(!id||seen.has(id)){batchStatus.textContent='Tên tệp không hợp lệ hoặc trùng số chương: '+file.name;return;}
  seen.add(id);list.push({id,file});
 }
 list.sort((a,b)=>a.id.localeCompare(b.id));
 const submit=batchForm.querySelector('button'),single=form.querySelector('button'),cancel=document.querySelector('#batch-cancel');
 if(single.disabled)return;
 batchRunning=true;batchStop=false;submit.disabled=true;single.disabled=true;cancel.disabled=true;batchPause.disabled=false;
 let done=0,uploaded=0,skipped=0,active='';
 batchProgress.max=list.length||1;batchProgress.value=0;
 try{
  const catalog=await requestResult('/api/bangtan/clips'),existing=new Set(catalog.chapters);
  const disk=await requestResult('/api/bangtan/clips/storage');
  const total=list.filter(x=>!existing.has(x.id)).reduce((sum,x)=>sum+x.file.size,0);
  batchStorage.textContent='Dung lượng còn trống: '+(disk.availableBytes/1024**3).toFixed(2)+' GiB. Tệp đã chọn chưa có: '+(total/1024**3).toFixed(2)+' GiB (ước tính trước khi tiếp tục phần dở).';
  // An estimate may overcount already staged bytes. Server checks the exact
  // remainder per chapter/chunk and preserves prior complete chapters.
  const token=await csrfForBatch(),restart=document.querySelector('#batch-restart').checked;
  for(const {id,file} of list){
   if(batchStop)break;
   active=id;
   const result=existing.has(id)?'existing':await uploadBatchFile(file,id,token,restart,offset=>{
    batchProgress.value=done+(offset/file.size);
    batchStatus.textContent=id+': '+Math.floor(offset/file.size*100)+'% · '+done+'/'+list.length+' chương';
   });
   if(result==='paused')break;
   if(result==='existing')skipped++;else uploaded++;
   done++;batchProgress.value=done;
  }
  batchStatus.textContent=(batchStop?'Đã tạm dừng. Chọn lại cùng tệp để tiếp tục. ':'Hoàn tất danh sách đã chọn. ')+uploaded+' mới · '+skipped+' đã có · '+done+'/'+list.length+'.';
 }catch(error){batchStatus.textContent=(active?active+': ':'')+(error.message||'Không hoàn tất được lượt nạp.')+' Chọn lại cùng tệp để tiếp tục. Đã xử lý '+done+'/'+list.length+'.';}
 finally{
  batchRunning=false;submit.disabled=false;single.disabled=false;cancel.disabled=false;batchPause.disabled=true;
  try{await reload(location.hash.slice(1));}catch{}
 }
});
document.querySelector('#batch-cancel').addEventListener('click',async ()=>{
 if(batchRunning||form.querySelector('button').disabled)return;
 const input=document.querySelector('#clip-chapter'),n=Number(input.value);
 if(!Number.isInteger(n)||n<1||n>212){batchStatus.textContent='Nhập số chương muốn xóa phần dở.';return;}
 const id='CH'+String(n).padStart(3,'0');
 if(!window.confirm('Chỉ xóa phần nạp dở của '+id+'? Clip đã có không bị xóa.'))return;
 const single=form.querySelector('button'),submit=batchForm.querySelector('button');single.disabled=true;submit.disabled=true;
 try{const token=await csrfForBatch();await requestResult('/api/bangtan/clips/'+id+'/resume',{method:'DELETE',headers:{'X-CSRF-Token':token}});batchStatus.textContent='Đã xóa phần nạp dở '+id+'.';}
 catch(error){batchStatus.textContent=error.message;}finally{single.disabled=false;submit.disabled=false;}
});

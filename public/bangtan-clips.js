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

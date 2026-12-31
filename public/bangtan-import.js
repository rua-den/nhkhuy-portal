'use strict';
const form=document.querySelector('#import'),state=document.querySelector('#status'),button=form.querySelector('button'),pack=document.querySelector('#pack'),pause=document.querySelector('#pause'),progress=document.querySelector('#progress'),restart=document.querySelector('#restart'),cancel=document.querySelector('#cancel');
const endpoint='/api/bangtan/import/resume';
let paused=false,running=false;
async function request(method,token,body,headers={}){
 const response=await fetch(endpoint,{method,headers:{'X-CSRF-Token':token,...headers},body});
 const raw=await response.text();let result;
 try{result=JSON.parse(raw)}catch{throw new Error('Máy chủ trả phản hồi không hợp lệ (HTTP '+response.status+'). Chọn lại cùng gói để tiếp tục.');}
 if(!response.ok)throw new Error(result.error||'Không nạp được gói (HTTP '+response.status+').');
 return result;
}
async function auth(){
 const me=await fetch('/api/auth/me');if(!me.ok)throw new Error('Phiên đăng nhập đã hết.');
 return (await me.json()).csrfToken;
}
function controls(active){running=active;button.disabled=active;pack.disabled=active;restart.disabled=active;cancel.disabled=active;pause.disabled=!active;}
pause.addEventListener('click',()=>{paused=true;pause.disabled=true;state.textContent='Sẽ tạm dừng sau phần hiện tại…';});
cancel.addEventListener('click',async()=>{
 if(running||!confirm('Chỉ hủy dữ liệu gói nạp dở, không xóa truyện hiện tại?'))return;
 controls(true);pause.disabled=true;
 try{await request('DELETE',await auth());state.textContent='Đã hủy gói nạp dở.';progress.value=0;}
 catch(e){state.textContent=e.message;}finally{controls(false);}
});
form.addEventListener('submit',async e=>{
 e.preventDefault();const file=pack.files[0];if(!file||running)return;
 if(file.size<1||file.size>120*1024*1024){state.textContent='Gói phải nhỏ hơn hoặc bằng 120 MiB.';return;}
 controls(true);paused=false;progress.max=file.size;progress.value=0;
 try{
  state.textContent='Đang kiểm SHA-256 của gói…';
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  const token=await auth();
  let result=await request('POST',token,JSON.stringify({size:file.size,sha256,restart:restart.checked}),{'Content-Type':'application/json'});
  while(result.state==='partial'){
   const {offset,chunkSize}=result;
   if(!Number.isSafeInteger(offset)||offset<0||offset>=file.size||chunkSize!==2*1024*1024)throw new Error('Tiến độ máy chủ không hợp lệ.');
   progress.value=offset;
   if(paused){state.textContent='Đã tạm dừng tại '+Math.floor(offset/file.size*100)+'%. Chọn lại cùng gói để tiếp tục.';return;}
   state.textContent='Đang nạp vào kho riêng… '+Math.floor(offset/file.size*100)+'%';
   result=await request('PUT',token,file.slice(offset,offset+chunkSize),{'Content-Type':'application/octet-stream','Upload-Offset':String(offset),'Upload-SHA256':sha256});
  }
  if(result.state!=='complete'||result.sha256!==sha256)throw new Error('Chưa xác nhận xuất bản; chọn lại cùng gói.');
  progress.value=file.size;state.textContent='Đã nạp '+result.chapters+' chương và '+result.images+' tranh. Mở trang đọc để kiểm tra.';
 }catch(error){state.textContent=error.message||'Không nạp được gói. Chọn lại cùng gói để tiếp tục.';}
 finally{controls(false);}
});

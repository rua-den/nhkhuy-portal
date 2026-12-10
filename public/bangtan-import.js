'use strict';
const form=document.querySelector('#import'),state=document.querySelector('#status'),button=form.querySelector('button');
form.addEventListener('submit',async e=>{
 e.preventDefault();const file=document.querySelector('#pack').files[0];if(!file)return;
 button.disabled=true;state.textContent='Đang nạp vào kho riêng…';
 try{
  const me=await fetch('/api/auth/me');if(!me.ok)throw new Error('Phiên đăng nhập đã hết.');
  const {csrfToken}=await me.json();
  const res=await fetch('/api/bangtan/import',{method:'POST',headers:{'Content-Type':'application/gzip','X-CSRF-Token':csrfToken},body:file});
  const result=await res.json();
  if(!res.ok)throw new Error(result.error||'Không nạp được gói.');
  state.textContent='Đã nạp '+result.chapters+' chương và '+result.images+' tranh. Mở trang đọc để kiểm tra.';
 }catch(error){state.textContent=error.message||'Không nạp được gói.';}
 finally{button.disabled=false;}
});

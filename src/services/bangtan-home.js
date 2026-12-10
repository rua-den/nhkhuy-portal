'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const groups=[[1,41,'Nhập học & những trận đầu'],[42,86,'Những mùa giải nối nhau'],[87,130,'Trở về & mùa bóng chuyền'],[131,168,'Ký ức, trường học & sân cầu'],[169,191,'Nằm viện, hồi phục & chung kết'],[192,212,'Cuối năm & chuyến đi Na Uy']];
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const entities=s=>s.replace(/&(?:amp|lt|gt|quot|#39|apos);/g,c=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&apos;':"'" }[c]));
const id=n=>String(n).padStart(3,'0');
async function home(root){
 const src=await fs.readFile(path.join(root,'index.html'),'utf8');
 const rows=Array.from(src.matchAll(/<li><a href="chapters\/CH(\d{3})\.html">([^<]*)<\/a> · 10 tranh<\/li>/g),m=>({
  n:Number(m[1]),title:entities(m[2]).replace(/^CH\d{3}\s*·\s*/,'').replace(/\s*·\s*Bangtan Novel\s*$/i,'')
 })).filter(v=>v.n>=1&&v.n<=212);
 if(!rows.length)return null;
 const groupsReady=groups.map(([start,end,name])=>({start,end,name,entries:rows.filter(v=>v.n>=start&&v.n<=end)})).filter(g=>g.entries.length);
 const label=g=>id(g.entries[0].n)+'–'+id(g.entries.at(-1).n);
 const chapters=groupsReady.map(g=>'<section class="band" id="chuong-'+g.start+'"><h3>CH'+label(g)+' · '+esc(g.name)+'</h3><ol class="chapter-list">'+g.entries.map(r=>'<li data-chapter="'+r.n+'"><a href="chapters/CH'+id(r.n)+'.html"><small>CH'+id(r.n)+'</small><span>'+esc(r.title)+'</span><span class="v">10 tranh</span></a></li>').join('')+'</ol></section>').join('');
 const jumps=groupsReady.map(g=>'<a href="#chuong-'+g.start+'">'+label(g)+'</a>').join('');
 let cover='art/CH001/CH001-01.webp';
 try{const f=await fs.realpath(path.join(root,'assets','cover.png'));if(f.startsWith(root+path.sep)&&(await fs.stat(f)).isFile())cover='assets/cover.png';}catch(err){if(err.code!=='ENOENT')throw err}
 const newest=id(rows.at(-1).n),total=rows.length,first=id(rows[0].n);
 return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bangtan · Tiểu thuyết</title><link rel="stylesheet" href="assets/style.css"><script defer src="assets/reader.js"></script></head>
<body><main class="shell"><div id="top"><div class="bar"><a class="mark" href="./">BANGTAN / NOVEL</a><nav aria-label="Menu chính"><a href="#muc-luc">Mục lục</a><a href="#huong-dan">Cách đọc</a><a href="/">Về Portal</a></nav><div class="tools"><button type="button" id="theme">Sáng / tối</button></div></div></div>
<header class="cover" style="background-image:url('${cover}');background-position:center right">
<div class="over">Tiểu thuyết nhập vai · Bản đọc riêng</div><h1>Bangtan</h1><p class="sub">Từ chiếc áo ướt ở cổng trường đến bàn ăn ở Na Uy. Mở một chương và đọc lại đúng lời mọi người đã nói.</p>
<div class="facts"><span class="pill">${total}/212 chương đã lên</span><span class="pill">${(total*10).toLocaleString('vi-VN')} tranh</span></div>
<div class="step"><a class="cta hot" href="chapters/CH${first}.html">Bắt đầu CH${first}</a><a class="cta" href="chapters/CH${newest}.html">Chương mới nhất · CH${newest}</a></div></header>
<aside class="notice" id="huong-dan"><b>Cách đọc:</b> Mỗi chương có trang riêng, 10 tranh theo mạch truyện và bản Markdown để đối chiếu. Bản đọc trên portal chỉ hiện những chương đã kiểm.</aside>
<section id="muc-luc"><div class="sectionhead"><h2>Mục lục</h2><div class="tools"><label for="q">Tìm chương</label><input id="q" type="search" placeholder="045 hoặc tiêu đề"><span id="found" aria-live="polite">${total} chương</span></div></div>
<nav class="anchorgrid" aria-label="Nhảy theo chặng">${jumps}</nav>${chapters}</section>
<footer><a href="#top">Về đầu trang</a> · Bangtan · Bản đọc riêng</footer></main></body></html>`;
}
module.exports={home};

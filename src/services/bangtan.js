'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {home}=require('./bangtan-home');
const {serveClip}=require('./bangtan-clips');
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.md':'text/plain; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const CH='(?:00[1-9]|0[1-9][0-9]|1[0-9][0-9]|20[0-9]|21[0-2])';
const ALLOW=new RegExp('^(?:index\\.html|assets/(?:style\\.css|reader\\.js|cover\\.png)|(?:chapters|source)/CH'+CH+'\\.(?:html|md)|art/CH'+CH+'(?:\\.svg|/CH'+CH+'-(?:0[1-9]|10)\\.webp))$');
const HEADERS={'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow, noarchive','content-security-policy':"default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
async function serveBangtan(req,res,requested,{root,send}){
 if(!['GET','HEAD'].includes(req.method))return send(res,405,'Method not allowed.','text/plain; charset=utf-8',{...HEADERS,allow:'GET, HEAD'});
 if(requested==='/bangtan'){res.writeHead(302,{location:'/bangtan/','cache-control':'private, no-store'});return res.end()}
 const file=requested.slice('/bangtan/'.length)||'index.html';
 const media=/^clips\/(CH[0-9]{3})\.mp4$/.exec(file);
 if(media)return await serveClip(req,res,path.dirname(root),media[1],send,HEADERS);
 const missing=()=>send(res,404,'Chương này chưa được đưa lên portal. Về mục lục: /bangtan/.','text/plain; charset=utf-8',HEADERS);
 if(!ALLOW.test(file)||file.startsWith('chapters/')&&!file.endsWith('.html')||file.startsWith('source/')&&!file.endsWith('.md'))return missing();
 try{
  const base=await fs.realpath(root), target=await fs.realpath(path.join(base,file));
  if(!target.startsWith(base+path.sep))return missing();
  const bytes=file==='index.html'?(await home(base)||await fs.readFile(target)):await fs.readFile(target);
  return send(res,200,bytes,TYPES[path.extname(file)],HEADERS);
 }catch(error){
  if(error.code==='ENOENT'||error.code==='ENOTDIR'||error.code==='EISDIR')return missing();
  throw error;
 }
}
module.exports={serveBangtan};

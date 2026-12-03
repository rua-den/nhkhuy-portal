'use strict';
(()=>{
const acts=Object.freeze(['moon-pad','moon-flight','moon-landing','moon-greeting','moon-rabbit','moon-earth','gym-hook','gym-rally','gym-slide','gym-rescue','gym-payoff']);
const visualStyles=Object.freeze({'retro-cel':'Hoạt hình cel cổ điển','anime-ink':'Anime mực tương phản','photo-album':'Album ảnh thể thao'});
const runtime=globalThis.ClipPlanner||(typeof module==='object'&&module.exports?require('./plan.js'):null);
const err=()=>new Error('Gói cảnh JSON không hợp lệ hoặc dùng loại cảnh chưa được hỗ trợ.');
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const text=(x,n)=>{
 if(typeof x!=='string'||!x.trim()||[...x].length>n||/[\u0000-\u001F]/u.test(x))throw err();
 return x.trim();
};
const slug=x=>{if(typeof x!=='string'||!/^[a-z0-9][a-z0-9-]{0,39}$/.test(x))throw err();return x;};
const list=(x,check,min,max)=>{if(!Array.isArray(x)||x.length<min||x.length>max)throw err();return x.map(check);};
const key=x=>x.normalize('NFC').toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const includes=(source,phrase)=>(' '+source+' ').includes(' '+phrase+' ');
const hit=(source,words)=>words.some(word=>includes(source,word));

function validate(pack) {
 if(!plain(pack)||pack.kind!=='clip-scene-pack'||pack.version!==1)throw err();
 const id=slug(pack.id), title=text(pack.title,42);
 const cast=Object.hasOwn(pack,'cast')?list(pack.cast,x=>text(x,16),2,2):null;
 const accent=pack.accent;
 if(typeof accent!=='string'||!/^#[a-f\d]{6}$/i.test(accent))throw err();
 const keywords=list(pack.keywords,x=>{const v=key(text(x,64));if(!v)throw err();return v;},1,12);
 const stories=list(pack.stories,s=>{
  if(!plain(s))throw err();
  const match=list(s.match,x=>{const v=key(text(x,64));if(!v)throw err();return v;},0,8);
  const shots=list(s.shots,shot=>{
   if(!plain(shot)||!acts.includes(shot.act))throw err();
   return {id:slug(shot.id),act:shot.act,label:text(shot.label,31)};
  },5,5);
  if(new Set(shots.map(x=>x.id)).size!==5||shots.some(x=>x.act.startsWith('gym-'))&&!shots.every(x=>x.act.startsWith('gym-')))throw err();
  const lines=list(s.lines,x=>text(x,96),5,5);
  return {id:slug(s.id),match,title:text(s.title,42),tagline:text(s.tagline,72),
   ending:text(s.ending,48),outro:text(s.outro,75),shots,lines};
 },1,4);
 if(stories[0].match.length||stories.slice(1).some(x=>!x.match.length)||new Set(stories.map(s=>s.id)).size!==stories.length)throw err();
 return {kind:'clip-scene-pack',version:1,id,title,accent,keywords,stories,...(cast?{cast}:{})};
}

const legacy=[
 ['oncall',/\b(?:server|on call|oncall|dashboard)\b|máy chủ/u],
 ['coast',/bãi biển|bờ biển|ven biển|sóng biển|hải đăng|biển lúc|ra biển/u],
 ['forest',/rừng|cắm trại|trekking/u],
 ['city',/thành phố|phố đêm|đô thị|qua phố|phố cổ/u],
 ['mountain',/đèo|đi phượt|săn mây|lên núi|đỉnh núi|leo núi/u]
];
const find=(prompt,label)=>prompt.match(new RegExp('(?:^|\\n)\\s*(?:'+label+')\\s*:\\s*([^\\n]+)','iu'))?.[1];
const photoStory=story=>Boolean(story?.shots.every(x=>x.act.startsWith('gym-')));
const isPhotoPlan=plan=>Boolean(plan?.scenePack&&photoStory(plan.scenePack.pack.stories.find(x=>x.id===plan.scenePack.storyId)));
function select(prompt,packs) {
 prompt=prompt.normalize('NFC').trim();
 // Captions/ending cannot silently choose a conflicting storyboard.
 const requested=key(find(prompt,'phong cách|style')||'');
 const visualStyle=['anime mực','anime mực tương phản','anime ink','jjk','shounen'].includes(requested)?'anime-ink':
  ['retro cel','hoạt hình cel cổ điển','cel cổ điển'].includes(requested)?'retro-cel':null;
 const topic=key(prompt.split('\n').filter(line=>!/^\s*(?:thoại \d|mở đầu|câu kết|kết|phong cách|style)\s*:/iu.test(line)).join(' '));
 const picks=packs.flatMap(pack=>{
  const story=pack.stories.slice(1).find(s=>hit(topic,s.match));
  return story||hit(topic,pack.keywords)?[{pack,story:story||pack.stories[0]}]:[];
 });
 if(picks.length===1){
  const {pack,story}=picks[0], original=runtime.rule(prompt);
  const explicitNames=/(?:hai bạn tên|hai nhân vật tên|tên là)\s+([\p{L}]+)\s+(?:và|&)\s+([\p{L}]+)/iu.test(prompt);
  const quotes=[...prompt.matchAll(/["“]([^"”]{1,120})["”]/gu)].map(x=>x[1]);
  const plan=runtime.clean({...original,names:pack.cast&&!explicitNames?pack.cast:original.names,
   title:find(prompt,'tiêu đề|tựa')||story.title,tagline:find(prompt,'mở đầu')||story.tagline,
   ending:find(prompt,'kết|câu kết')||story.ending,outro:story.outro,
   stops:story.shots.map(s=>s.label),lines:story.lines.map((line,i)=>find(prompt,'thoại '+(i+1))||quotes[i]||line)});
  return {plan:{...plan,scenePack:{pack,storyId:story.id},...(photoStory(story)?{visualStyle:'photo-album'}:visualStyle?{visualStyle}:{})},label:pack.title};
 }
 if(picks.length>1)return null;
 const themes=legacy.filter(([,pattern])=>pattern.test(topic)).map(([theme])=>theme);
 if(themes.length!==1)return null;
 const plan=runtime.rule(prompt,themes[0]);
 return {plan,label:null,styleUnavailable:Boolean(visualStyle)};
}

function cleanPlan(saved) {
 const plan=runtime.clean(saved);
 if(!Object.hasOwn(saved,'scenePack'))return plan;
 if(!plain(saved.scenePack))throw err();
 const pack=validate(saved.scenePack.pack),storyId=slug(saved.scenePack.storyId);
 const story=pack.stories.find(s=>s.id===storyId);
 if(!story)throw err();
 return {...plan,scenePack:{pack,storyId},...(photoStory(story)?{visualStyle:'photo-album'}:
  Object.hasOwn(visualStyles,saved.visualStyle)&&saved.visualStyle!=='photo-album'?{visualStyle:saved.visualStyle}:{})};
}
const api={acts,visualStyles,validate,select,cleanPlan,isPhotoPlan};
if(typeof module==='object'&&module.exports)module.exports=api;
else globalThis.ClipScenePacks=api;
})();

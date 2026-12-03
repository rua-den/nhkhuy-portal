(()=>{
'use strict';
const cv=document.querySelector('canvas'), g=cv.getContext('2d'), W=720,H=1280;
const sin=Math.sin,cos=Math.cos, mix=(a,b,p)=>a+(b-a)*p,clamp=(x)=>Math.min(1,Math.max(0,x)), smooth=(x)=>{x=clamp(x);return x*x*(3-2*x)};
const moon='#f4e7b4', ink='#172b31', cream='#fff0d1', teal='#4cb3a6', rust='#f39457';
let T=0, P=null;
window.setPlan=p=>{P=p;window.DUR=p?.duration??0};
const spoken=i=>'“'+P.lines[i]+'”';
function fit(s,x,y,n,c=cream,f='Noto Sans',a='left',max=600){
 g.font='700 '+n+'px "'+f+'"';const w=g.measureText(s).width;
 txt(s,x,y,Math.min(n,n*max/Math.max(1,w)),c,f,a);
}
function wrap(s,max,n,f='Noto Sans'){
 const w=s.split(/\s+/u);g.font='700 '+n+'px "'+f+'"';
 let lines=[''];for(const a of w){const i=lines.length-1,b=lines[i]?lines[i]+' '+a:a;
 if(lines[i]&&g.measureText(b).width>max&&lines.length<2)lines.push(a);else lines[i]=b;}return lines;
}

const rng=(n)=>{let z=sin(n*127.1+311.7)*43758.5453;return z-Math.floor(z)};
function fill(c){g.fillStyle=c}
function rect(x,y,w,h,c){fill(c);g.fillRect(x,y,w,h)}
function dot(x,y,r,c){ellipse(x,y,r,r,c)}
function ellipse(x,y,rx,ry,c){fill(c);g.beginPath();g.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,Math.PI*2);g.fill()}
function path(points,c){fill(c);g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(p=>g.lineTo(...p));g.closePath();g.fill()}
function line(pts,c,w=3){g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(...pts[0]);pts.slice(1).forEach(p=>g.lineTo(...p));g.stroke()}
function box(x,y,w,h,r,c){fill(c);g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function grad(x,y,x2,y2,stops){const a=g.createLinearGradient(x,y,x2,y2);stops.forEach(([p,c])=>a.addColorStop(p,c));return a}
function txt(s,x,y,n,c=cream,f='Noto Sans',a='left',w=700){g.font=w+' '+n+'px "'+f+'"';g.textAlign=a;g.textBaseline='alphabetic';fill(c);g.fillText(s,x,y)}
function pine(x,y,h,c){const w=h*.48;rect(x-h*.027,y-h*.49,h*.054,h*.53,c);for(let j=0;j<3;j++){const a=y-h+j*h*.215;path([[x,a],[x+w*(.26+j*.09),a+h*.52],[x-w*(.26+j*.09),a+h*.52]],c)}}
function slope(y,amp,seed,shift,c, highlight){let pts=[];for(let x=-30;x<W+40;x+=20){const xx=x+shift;pts.push([x,y+amp*(sin(xx*.006+seed)*.59+sin(xx*.016+seed*2)*.23+sin(xx*.032+seed)*.11)])}path([...pts,[W+40,H],[-40,H]],c);if(highlight)line(pts,highlight,2);return pts;}
function cloud(y,seed,c,rate=1,amp=1,offset=0){
 let p=[]; for(let x=-25;x<=760;x+=15){let z=x+T*rate+offset;p.push([x,y+amp*(30*sin(z*.009+seed)+13*sin(z*.024+3*seed)+6*sin(z*.044+seed))]);}
 let gradFog=grad(0,y-56,0,y+140,[[0,c],[.52,c],[1,'#cbdad300']]); path([...p,[760,y+165],[-30,y+165]],gradFog);
}
function grain(){g.save();g.globalAlpha=.098;g.fillStyle=grainP;g.fillRect(0,0,W,H);g.restore()}
let tile=document.createElement('canvas');tile.width=tile.height=160;let b=tile.getContext('2d');for(let i=1;i<2550;i++){b.fillStyle=i%3?'#fff8dc':'#101f29';b.globalAlpha=.13+rng(i*2)*.5;b.fillRect(rng(i+223)*160,rng(i-910)*160,1+rng(i+11),1)}const grainP=g.createPattern(tile,'repeat');
function sky(mode){
 const palettes={night:['#142333','#374353','#cc8672'], fog:['#59787a','#899d96','#d4ceab'], day:['#3b827f','#d2ba90','#ffdca0']},p=palettes[mode];
 rect(0,0,W,H,grad(0,0,0,H,[[0,p[0]],[.50,p[1]],[.82,p[2]]]));
 if(mode==='night'){
   for(let n=1;n<43;n++){const x=rng(n+10)*W,y=45+rng(n+91)*520;dot(x,y,.8+rng(n)*1.45,'rgba(255,234,175,'+(.25+.3*sin(n+T*.8))+')')}
   dot(540,371,45,moon);dot(556,356,44,'#414956');
 }
 if(mode==='day'){const halo=g.createRadialGradient(508,410,44,508,410,232);halo.addColorStop(0,'#ffd58791');halo.addColorStop(1,'#ffe8a300');rect(0,130,W,550,halo);dot(508,410,61,'#ffe7a8');}
}
function scenery(mode,move=0){
 sky(mode);
 if(P.theme==='coast'){
   slope(625,71,1.2,move*.09,mode==='day'?'#729b8d':'#526774');
   rect(0,653,W,348,grad(0,653,0,1010,[[0,mode==='day'?'#5fae9f':'#395d68'],[1,'#263f50']]));
   for(let i=1;i<32;i++){const x=((rng(i*37)*850+T*(4+i%5))%850)-60,y=665+rng(i+42)*223;
   line([[x,y],[x+10+52*rng(i+20),y+sin(T+i)*1.6]],mode==='day'?'#d5e5b780':'#a0c6c16d',1.1+i%3*.65);}
   path([[411,882],[527,767],[578,761],[607,811],[750,845],[750,H],[0,H],[0,963]],mode==='day'?'#477675':'#304d56');
   rect(576,713,19,87,'#d8cba2');rect(576,742,19,10,'#aa6b59');rect(576,769,19,10,'#aa6b59');
   path([[569,716],[585,695],[601,716]],'#9b5951');dot(585,719,4,'#ffeaa4');return;
 }
 if(P.theme==='city'){
   for(let j=0;j<2;j++){for(let i=-2;i<11;i++){const k=i+21*j,x=i*82-(move*(.15+j*.2)%82),h=72+rng(k+12)*204+j*29,y=790+j*110-h;
   const bw=51+rng(k+88)*31;
   rect(x,y,bw,h,j?(mode==='day'?'#426e70':'#293f4c'):(mode==='day'?'#799b8d':'#536673'));
   for(let a=0;a<4;a++)for(let b=0;b<8;b++)if(y+22+b*21<790+j*110&&x+10+a*14<x+bw-7&&rng(a+b*5+k*7)>.57)rect(x+10+a*14,y+22+b*21,5,8,mode==='day'?'#b5c3a0':'#dabc7bb1');
   }}
   slope(946,37,1.32,move*.58,'#27494c');return;
 }
 if(P.theme==='forest'){
   slope(758,130,4,move*.18,mode==='day'?'#789c77':'#4c6460');
   for(let k=0;k<3;k++){for(let i=-2;i<13;i++){const x=i*83-(move*(.17+.15*k)%83);const h=108+rng(i+61+k*30)*290;
   pine(x,771+k*64+rng(i+k*36)*69,h,(mode==='day'?['#63826b','#39695c','#29584c']:['#526c67','#395750','#294741'])[k]);}}
   slope(978,83,5,move*.42,mode==='day'?'#365f53':'#2b4746');return;
 }
 if(mode==='night'){slope(598,149,1.1,move*.09,'#495a64','#667178');slope(690,190,3,move*.20,'#384d55');slope(775,115,8,move*.32,'#2c484c');cloud(699,2,'#96a09b46',7,.6);slope(864,80,14,move*.52,'#233d3f')}
 if(mode==='fog'){slope(625,160,2,move*.15,'#718987','#9aada4');cloud(630,2,'#bdcabe66',15,.85);slope(778,155,3.7,move*.32,'#5a7570');cloud(731,7,'#bec9bf86',19,.78);slope(846,98,1.8,move*.45,'#4b6764');cloud(810,4,'#c7d0bd83',24,1)}
 if(mode==='day'){
   slope(581,149,2,move*.08,'#899b85','#d2c592');slope(690,155,3,move*.16,'#688e82');
   cloud(682,2,'#e7dec0',12,1.13);cloud(760,7,'#f6e7c5',-9,.99);
   slope(877,112,3.66,move*.32,'#46706b');cloud(802,3,'#f0e5cba1',18,.6); slope(944,96,5,move*.55,'#315957');
 }
}
function curvedRoad(v){
 path([[-50,948],[60,891],[255,866],[480,873],[710,819],[780,815],[780,1078],[563,1060],[260,1100],[-50,1160]],'#577071');
 path([[-50,970],[60,910],[255,884],[480,892],[730,835],[780,839],[780,1041],[563,1040],[252,1081],[-50,1136]],'#2a4147');
 line([[-30,1112],[242,1056],[552,1014],[736,1012]],'#7b978b',5);
 for(let j=-2;j<10;j++){let x=j*120-(v%120);let y=982-(x-300)*.12;line([[x,y],[x+63,y-7]],'#bbab77',5)}
}
function wheel(x,y,r,q){
 dot(x,y,r+4,'#101f25');dot(x,y,r-5,'#697e72');dot(x,y,r-10,'#233b3e');for(let j=0;j<6;j++){let a=q+j*Math.PI/3;line([[x,y],[x+cos(a)*(r-9),y+sin(a)*(r-9)]],'#b9b29a',2.5)}dot(x,y,5,'#d8cda8');
}
function bike(x,y,s,q){
 g.save();g.translate(x,y+sin(T*15)*2);g.scale(s,s);
 g.save();ellipse(2,38,141,16,'#14252b90');g.restore();
 const lamp=g.createLinearGradient(94,0,266,0);lamp.addColorStop(0,'#ffe3a579');lamp.addColorStop(1,'#ffe3a500');path([[88,-51],[290,-74],[290,2],[88,-33]],lamp);
 wheel(-91,1,35,q);wheel(91,1,35,q);
 line([[-97,0],[-63,-46],[14,-30],[31,-9],[-92,1]],'#e17850',12);line([[92,1],[67,-66],[55,-67]],'#b6c1a0',10);
 path([[-78,-59],[-24,-69],[2,-56],[22,-62],[65,-51],[62,-28],[25,-25],[6,-12],[-54,-21]],'#bf6049');
 path([[5,-53],[25,-65],[55,-58],[71,-46],[49,-36],[18,-39]],'#f6a963');
 box(-81,-67,69,13,6,'#172b32');box(-19,-59,35,13,5,'#172b32');
 dot(83,-54,11,'#fce4a7');dot(-87,-46,6,'#ff7755');box(-3,-18,42,13,6,'#7a9388');
 rider(-47,-71,.76,1);rider(22,-69,.81,0);
 g.restore();
}
function helmet(c, face, x,y,r,profile=false){
 dot(x,y,r+3,ink);dot(x,y,r,c); path([[x-r,y-4],[x-r*.73,y-r*.64],[x+r*.18,y-r*.78],[x+r*.87,y-r*.26],[x+r*.99,y+6],[x-r*.59,y+8]],c);
 g.save();if(profile)ellipse(x+r*.30,y+r*.08,r*.58,r*.38,'#223743');else ellipse(x,y+6,r*.77,r*.38,'#223743');g.restore();
 const v=profile?x+r*.43:x;line([[v-r*.31,y+r*.02],[v+r*.26,y-r*.08]],'#a9d3bd',2.8);
 line([[x-r*.66,y-r*.48],[x-r*.28,y-r*.72],[x+r*.17,y-r*.75]],'#fff2c581',2.3);
}
function rider(x,y,s,alt){
 g.save();g.translate(x,y);g.scale(s,s);const c=alt?rust:teal,dark=alt?'#aa5444':'#2e7472';
 line([[-8,12],[6,43],[-9,70]],'#213039',15);line([[-10,70],[9,69]],'#e8ba86',8);
 box(-31,-59,28,48,9,dark);line([[-26,-49],[-20,-20]],'#ffdeaa85',2);
 line([[-4,-56],[7,-29],[-2,2]],c,28);
 line([[5,-46],[26,-24],[alt?27:54,alt?-14:-22]],dark,12);dot(alt?27:54,alt?-14:-22,6,'#f0bb89');
 helmet(c,null,3,-76,26,true);g.restore();
}
function walker(x,y,s,alt,pose,delay=0){
 g.save();g.translate(x,y+1.6*sin(T*3+delay));g.scale(s,s);
 const c=alt?rust:teal, dark=alt?'#a95846':'#327b77';
 ellipse(0,3,75,13,'#182e3155');
 const step=pose==='walk'?sin(T*9+delay)*31:0, a1=Math.max(0,step*.42), a2=Math.max(0,-step*.42);
 line([[-23,-64],[-26+step*.55,-28-a1*.4],[-32+step,-5-a1]],'#263f46',26);line([[21,-64],[25-step*.55,-32-a2*.4],[29-step,-5-a2]],'#213941',26);
 box(-47+step,-13-a1,38,15,7,'#171f28');box(15-step,-13-a2,38,15,7,'#171f28');
 box(-54,-156,32,88,12,dark);box(20,-155,31,83,11,dark);
 box(-39,-161,77,109,24,c);path([[-36,-109],[34,-121],[34,-110],[-37,-97]],'#ede1b799');
 line([[0,-154],[0,-56]],dark,3);box(-25,-90,18,7,3,dark);box(8,-90,18,7,3,dark);
 const bend=pose==='cup'?8:(pose==='point'?55:-24), yy=pose==='cup'?-110:(pose==='point'?-158:-84);
 line([[28,-145],[51,-113],[52+bend,yy]],dark,17);dot(52+bend,yy,9,'#e6ae81');
 line([[-28,-144],[-49,-111],[-46,-82]],dark,17);dot(-46,-82,9,'#e8ac7c');
 helmet(c,null,0,-188,42);
 if(pose==='cup'){cup(62,-122,.55)}
 g.restore()
}
function cup(x,y,s){g.save();g.translate(x,y);g.scale(s,s);ellipse(8,-27,28,22,'#253b3c');ellipse(8,-27,22,15,'#ad654d');box(-29,-53,48,51,9,'#edb47c');ellipse(-5,-52,24,8,'#fbd2a0');ellipse(-5,-52,18,5,'#573d37');
 for(let j=0;j<3;j++){const q=T*2+j;line([[j*13-20,-62],[j*13-25+sin(q)*6,-76],[j*13-17+cos(q)*5,-90-j%2*8]],'#f6edcfa5',3)}g.restore()}
function lookout(day,u){
 const steel=day?'#3d5f57':'#5b6d63';path([[0,930],[440,882],[720,907],[720,1280],[0,1280]],day?'#294d4c':'#3a5352');
 path([[0,957],[440,912],[720,933],[720,1004],[449,976],[0,1037]],day?'#a48764':'#a09372');
 for(let i=0;i<6;i++){const x=22+i*145,y=898-(x<435?x*.08:35-(x-435)*.05);line([[x,y-83],[x,y]],steel,11);dot(x,y-83,6,steel)}
 line([[0,816],[440,780],[720,796]],steel,13);line([[0,849],[440,813],[720,829]],steel,8);
}
function frontTrees(k,day=false){
 if(P.theme==='city'||P.theme==='coast')return;const c=day?'#214943':'#213c41';for(let i=0;i<11;i++){let x=((i*111-k*.62)%1000+1000)%1000-130; if(x>152&&x<569)continue; let y=960+rng(i*6)*143;pine(x,y,76+137*rng(i+40),c)}
}
function top(i,label,style='light'){
 const c=style==='dark'?'#173e42':cream;
 line([[52,91],[668,91]],style==='dark'?'#173e4260':'#ffeece60',1.4);
 dot(61,58,6,style==='dark'?'#a96040':'#f6a76e');txt(P.scenePack?'NHẬT KÝ XƯỞNG CLIP':P.theme==='oncall'?'NHẬT KÝ CA TRỰC':'NHẬT KÝ ĐƯỜNG ĐI',79,65,19,c,'Noto Sans','left',700);
 txt('0'+i+' / 05',668,65,19,c,'Noto Sans','right',700);
 if(label) fit(label.toLocaleUpperCase('vi'),54,128,18,c,'Noto Sans','left',615);
}
function cap(who,l1,l2,color=teal){
 const y=1004;
 box(45,y,630,l2?133:110,16,'#122b32ed');
 rect(45,y+19,5,l2?95:72,color);
 txt(who.toLocaleUpperCase('vi'),67,y+31,17,color);
 const auto=l2?[l1,l2]:wrap(l1,574,30);
 if(auto.length===2&&g.measureText(l1).width>0){box(45,y,630,133,16,'#122b32ef');rect(45,y+19,5,95,color);txt(who.toLocaleUpperCase('vi'),67,y+31,17,color)}
 auto.forEach((a,i)=>fit(a,67,y+70+i*38,30,cream,'Noto Sans','left',578));
}
function vignette(){
 const v=g.createRadialGradient(360,595,280,360,595,768);v.addColorStop(0,'#14283000');v.addColorStop(1,'#15273352');rect(0,0,W,H,v);
}
function scene1(t){
 scenery('night',t*14);slope(1010,122,4,t*13,'#203b40');frontTrees(t*30);
 path([[-30,1040],[169,955],[270,970],[412,998],[753,969],[753,1280],[-30,1280]],'#253d43');
 path([[-30,1070],[125,1001],[224,1002],[443,1045],[749,1018],[749,1052],[424,1065],[225,1031],[121,1031],[-30,1108]],'#62777a');
 let x=130+t*97;dot(x,1046-(x-200)*.04,4,moon);line([[x-9,1045],[x+7,1042]],'#ffe7a0',2.5);
 vignette();top(1,P.stops[0]);
 const title=wrap(P.title.toLocaleUpperCase('vi'),610,87,'Noto Serif');
 title.forEach((a,i)=>fit(a,48,306+i*103,i?101:83,i?moon:cream,'Noto Serif','left',622));
 line([[53,432],[233,432]],rust,3);
 wrap(P.tagline,612,24).forEach((a,i)=>fit(a,53,477+i*32,24,cream,'Noto Sans','left',615));
}
function scene2(t){
 const u=t-4;scenery('night',u*76);cloud(860,5,'#a3b9ad25',19,.6);curvedRoad(u*93);
 frontTrees(u*195);
 if(P.ride==='walk'){
  walker(247+u*37,955,1.12,0,'walk',0);walker(395+u*38,944,1.06,1,'walk',2.3);
 }else bike(332+45*sin(u*.7),862,1.32,u*9);
 if(P.weather==='rain') rain(.7);
 g.save();for(let i=0;i<18;i++){let x=((rng(i+71)*W-u*(63+35*rng(i)))%W+W)%W;let y=570+455*rng(i+3);line([[x,y],[x+11+23*rng(i+9),y-2]],'#d7d9b137',1.8)}g.restore();
 vignette();top(2,P.stops[1]);cap(P.names[0],spoken(0),null,teal);
}
function scene3(t){
 const u=t-8;scenery(P.weather==='clear'?'day':'fog',u*39);lookout(false,u);
 walker(264,952,1.28,0,'idle');walker(450,949,1.27,1,'point',1.8);
 if(P.weather==='fog'){g.save();cloud(626,7,'#d6ded0a0',47,.7);cloud(760,4,'#d4dbd0a2',31,.71);cloud(875,1,'#cbd9cf7a',-37,.62);g.restore();}
 if(P.weather==='rain')rain(1);
 vignette();top(3,P.stops[2]);
 if(t<ClipDialogue.marks.classic[2])cap(P.names[1],spoken(1),null,rust);else cap(P.names[0],spoken(2),null,teal);
}
function scene4(t){
 const u=t-13,zoom=1+u*.027;
 scenery('fog',u*27);cloud(651,6,'#d8dfc975',25,.67);
 g.save();g.translate(360,808);g.scale(zoom,zoom);g.translate(-360,-808);
 ellipse(377,904,278,65,'#4b665fa0'); path([[0,967],[171,854],[513,835],[720,918],[720,1280],[0,1280]],'#6b5349');path([[0,977],[171,873],[513,855],[720,937],[720,1280],[0,1280]],'#987b61');
 for(let i=0;i<8;i++)line([[0,985+i*34],[180,900+i*37],[515,877+i*37],[720,943+i*37]],'#6c554b',2);
 g.save();g.translate(367,773);g.scale(3.6,3.6);prop();g.restore();
 path([[0,824],[148,749],[258,761],[286,796],[267,840],[104,863],[0,925]],'#286d6a');
 path([[720,756],[555,748],[469,763],[449,799],[476,832],[654,845],[720,887]],'#b7604c');
 box(209,768,76,56,23,'#e6ab7e');box(446,767,67,55,22,'#e4aa7c');
 g.restore();
 vignette();top(4,P.stops[3]);cap(P.names[1],spoken(3),null,rust);
}
function scene5(t){
 const u=t-17;
 scenery('day',u*13);lookout(true,u);
 frontTrees(230,true);
 walker(270,961,.87,0,'idle');walker(437,960,.89,1,P.prop==='coffee'?'cup':'idle',1.8);
 const a=1-smooth(u/3.75);
 if(P.weather==='fog'&&a>0){g.save();g.globalAlpha=a;cloud(519,3,'#cad5bfef',54,1.75);cloud(702,7,'#cdd6c6ed',41,1.49);cloud(860,4,'#d1dcc887',-33,1);g.restore()}
 if(u>1.5){
  g.save();g.globalAlpha=smooth((u-1.5)/2);for(let i=0;i<3;i++){const x=534+(u-1)*19+i*18,y=485-i*13+sin(u+i)*6;line([[x-7,y],[x,y-3],[x+6,y+1]],'#405e57',2)}g.restore()
 }
 vignette();top(5,P.stops[4]);
 if(t<ClipDialogue.marks.classic[5]){ cap(P.names[0],spoken(4),null,teal); }
 else {
   g.save();g.globalAlpha=smooth((u-4.2)*3);box(45,975,630,150,19,'#142f33ed');fit(P.ending,360,1041,43,cream,'Noto Serif','center',570);fit(P.outro,360,1089,22,'#ebc393','Noto Sans','center',565);g.restore();
 }
}

function rain(k){
 for(let i=0;i<66;i++){let x=(rng(i+12)*850+T*(95+i%10))%850-65,y=(rng(i+87)*H+T*(370+i*4))%H;
 line([[x,y],[x+13*k,y+38*k]],'#d0ebdf66',1.3);}
}
function prop(){
 if(P.prop==='coffee'){cup(0,0,1);return;}
 if(P.prop==='map'){
  const paper=[[-55,-62],[-20,-73],[12,-61],[48,-70],[56,-12],[16,0],[-21,-11],[-52,0]];
  path(paper,'#edd69c');line([[-20,-72],[-21,-12]],'#ab895b',1.7);line([[12,-60],[16,-2]],'#ab895b',1.7);
  line([[-42,-15],[-34,-42],[-13,-32],[4,-46],[21,-25],[39,-43]],'#518475',3);
  const q=1+sin(3*T)*.16;dot(39,-43,6*q,'#c85f50');dot(39,-43,2.2,'#fce1a2');return;
 }
 const glow=g.createRadialGradient(0,-34,7,0,-34,62);glow.addColorStop(0,'#ffcb648a');glow.addColorStop(1,'#ffd28500');rect(-64,-98,128,128,glow);
 g.strokeStyle='#2e3e37';g.lineWidth=4;g.beginPath();g.arc(0,-64,17,Math.PI,0);g.stroke();
 box(-21,-68,42,65,12,'#385245');box(-15,-56,30,41,8,'#ffe494');
 ellipse(0,-33,5+sin(T*14),11,'#fff9ce');line([[-9,-53],[9,-17]],'#a66542',1.6);line([[9,-53],[-9,-17]],'#a66542',1.6);
}
// Five shot-local stages: establishing, insert, reaction, action and payoff.
function studioWindow(t){
 const gradNight=grad(0,0,W,H,[[0,'#142432'],[.58,'#1d303c'],[1,'#131e29']]);
 rect(0,0,W,H,gradNight);
 g.save();g.beginPath();g.roundRect(46,178,628,560,22);g.clip();
 rect(46,178,628,560,'#101d2d');
 dot(540,284,32,'#e7cf95');dot(555,271,29,'#101d2d');
 for(let i=0;i<13;i++){
  const x=i*53,y=530+rng(i+85)*150;
  rect(x,y,45,280,i%2?'#192d41':'#17283a');
  for(let n=0;n<9;n++)if(rng(i*13+n)>.5)rect(x+8+12*(n%3),y+17+Math.floor(n/3)*20,6,9,'#e8b26b73');
 }
 if(P.weather==='rain')for(let i=0;i<46;i++){
  const x=(rng(i+18)*780+t*28)%780-30,y=(rng(i+91)*570+t*(130+i%5*20))%570+178;
  line([[x,y],[x-8,y+42]],'#80b5cc42',2);
 }
 g.restore();
 line([[360,178],[360,737]],'#334854',10);
 rect(0,874,W,410,grad(0,855,W,1280,[[0,'#454341'],[1,'#171f2a']]));
 line([[0,873],[720,873]],'#826450',9);
}
function studioScreen(x,y,w,h,u,phase){
 const ok=phase==='ok', typing=phase==='typing',c=ok?'#7fedbc':typing?'#f3cf8e':'#ff8574';
 box(x-11,y-12,w+22,h+24,16,'#17212c');
 box(x,y,w,h,9,'#233e4a');
 box(x+7,y+7,w-14,h-14,5,'#111f28');
 rect(x+14,y+17,w-28,.11*h,'#263f49');
 txt('STATUS / WEB',x+25,y+.19*h,.07*h,'#b8d3d6');dot(x+w-29,y+.16*h,.020*h,c);
 fit(ok?'ALL SYSTEMS OK':typing?'RESTARTING…':'SERVICE DOWN',x+25,y+.40*h,.125*h,c,'Noto Sans','left',w-49);
 const graph=Array.from({length:22},(_,i)=>[x+25+(w-50)*i/21,y+h*(.63+.04*sin(i+u*3)+(ok?0:i>12?.08:0))]);
 line(graph,c,Math.max(2,h*.014));
 box(x+25,y+h*.80,w-50,11,5,'#314552');
 box(x+25,y+h*.80,(w-50)*(ok?.34:typing?mix(.92,.34,smooth(u*.7)):.94),11,5,c);
}
function studioPerson(x,y,s,alt,u,turn){
 g.save();g.translate(x,y);g.scale(s,s);
 const coat=alt?'#bd7865':'#538e92', bob=sin(u*3)*2, profile=smooth(turn);
 box(-73,-141+bob,148,162,42,coat);
 ellipse(0,-173+bob,52,61,'#c88971');
 path([[-53,-176+bob],[-52,-210+bob],[-25,-233+bob],[15,-234+bob],[51,-208+bob],[52,-181+bob],[26,-194+bob],[-12,-198+bob],[-32,-175+bob]],'#252a38');
 const shift=profile*25;
 dot(-18+shift,-171+bob,3.8,'#23232b');
 if(profile<.68)dot(16+shift,-171+bob,3.8,'#23232b');
 line([[5+shift,-149+bob],[17+shift,-149+bob]],'#6e4038',3);
 g.restore();
}
function oncall(t){
 const stage=t<4?0:t<8?1:t<13?2:t<17?3:4;
 const u=t-[0,4,8,13,17][stage];
 studioWindow(u);
 if(stage===0){
  studioScreen(411,696,209,132,u,'down');
  studioPerson(173,922,1.11,0,u,0);
  const desk=grad(0,150,650,696,[[0,'#111f2def'],[1,'#0e202600']]);
  rect(0,150,720,550,desk);
  wrap(P.title.toLocaleUpperCase('vi'),602,79,'Noto Serif').forEach((s,i)=>fit(s,54,328+i*103,79,cream,'Noto Serif','left',600));
  fit(P.tagline,57,570,27,'#f1c89a','Noto Sans','left',606);
 }else if(stage===1){
  // Wide rings fade at a lower frequency than the phone's damped vibration.
  const appear=smooth(u*2.1), r=22+42*(u%1.1),v=sin(u*38)*9*Math.exp(-u*1.4);
  g.save();g.translate(360+v,688+(1-appear)*106);g.rotate(-.09+(1-appear)*.09+v*.003);g.scale(.95+u*.017,.95+u*.017);
  ellipse(18,201,170,39,'#12191d88');
  box(-149,-254,298,510,34,'#111921');box(-135,-240,270,481,28,'#2b424c');
  box(-48,-225,96,12,6,'#111921');
  txt('00:43',0,-137,48,cream,'Noto Sans','center');
  box(-119,-78,238,151,13,'#542e38');
  dot(-92,-44,8,'#ff8a76');txt('CẢNH BÁO',-72,-37,21,'#ffbfa3');
  txt('Server mất tín hiệu',0,2,25,cream,'Noto Sans','center');
  txt('VỪA XONG',0,44,15,'#f5b69d','Noto Sans','center');
  g.restore();
  for(const side of [-1,1])line([[360+side*(157+r),628],[360+side*(166+r),662],[360+side*(159+r),693]],'rgba(255,143,123,'+(.64*(1-(u%1.1)/1.1))+')',3);
  cap(P.names[0],spoken(0),null,'#f19381');
 }else if(stage===2){
  const turn=smooth((u-.35)/1.15);
  studioScreen(305-u*3,359,345,251,u,'down');
  const light=g.createRadialGradient(454,550,28,454,550,342);
  light.addColorStop(0,'#fa8c6f39');light.addColorStop(1,'#fa8c6f00');rect(0,250,720,700,light);
  studioPerson(195-turn*44,898,1.75,0,u,turn);
  studioPerson(507+turn*18,963,1.13,1,u,turn);
  const who=t<ClipDialogue.marks.oncall[2]?1:0;
  cap(P.names[who],spoken(who===1?1:2),null,who===1?rust:teal);
 }else if(stage===3){
  studioScreen(102,283,515,337,u,'typing');
  const progress=smooth(u*.37);
  box(83,750,555,168,17,'#2d3b47');
  for(let j=0;j<4;j++)for(let i=0;i<12;i++){
   const active=(i+j*12)===Math.floor(u*12)%48, x=102+i*43+j*5,y=766+j*34;
   box(x,y,34,24,4,active?'#f9d299':'#62747c');
  }
  for(let n=0;n<2;n++){
   const x=mix(175+n*288,242+n*226,progress)+sin(u*8+n*2)*18,y=960+sin(u*10+n*2)*14;
   ellipse(x,y-24,41,23,'#c78671');
   for(let f=0;f<4;f++)ellipse(x-31+f*18,y-53+sin(u*12+f)*7,8,30,'#de9d80');
   box(x-37,y-8,76,87,20,n?'#a46555':'#3a696e');
  }
  cap(P.names[1],spoken(3),null,rust);
 }else{
  studioScreen(82+u*2,269+u*2,554-u*4,422-u*4,u,'ok');
  studioPerson(174,914,1.1,0,u,1);studioPerson(529,921,1.23,1,u,0);
  if(t<ClipDialogue.marks.oncall[5])cap(P.names[0],spoken(4),null,teal);
  else{
   g.save();g.globalAlpha=smooth((u-3.4)*2);
   box(45,967,630,148,21,'#122731f2');
   fit(P.ending,360,1036,47,cream,'Noto Serif','center',577);
   fit(P.outro,360,1084,23,'#a7dac2','Noto Sans','center',570);
   g.restore();
  }
 }
 vignette();
 top(stage+1,P.stops[stage]);
}

// Scene packs may arrange these reusable Canvas acts; their JSON never executes code.
const lunarMarks=[0,4,8,13,17,26];
function starField(u){
 rect(0,0,W,H,grad(0,0,W,H,[[0,'#0d1532'],[.47,'#24234e'],[1,'#50395c']]));
 for(let i=1;i<=88;i++){
  const x=rng(i*17)*W,y=rng(i*73)*1050,twinkle=.32+.27*sin(i+u*7);
  dot(x,y,i%11===0?2.6:1.35,'rgba(249,236,210,'+twinkle+')');
 }
}
function lunarDisc(x,y,r){
 dot(x,y,r,'#edd4a9');
 g.save();g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.clip();
 for(let i=0;i<11;i++){
  const px=x+r*(rng(i*2+5)*2-1), py=y+r*(rng(i*7+2)*2-1);
  ellipse(px,py,r*(.06+rng(i+54)*.12),r*.084,'#b693875e');
 }
 g.restore();
}
function risingEarth(x,y,r){
 const halo=g.createRadialGradient(x,y,r*.6,x,y,r*1.45);halo.addColorStop(0,'#9ee5ff5e');halo.addColorStop(1,'#aaefff00');
 rect(x-r*1.5,y-r*1.5,r*3,r*3,halo);dot(x,y,r,'#6ca7ce');
 g.save();g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.clip();g.translate(x,y);g.scale(r,r);
 path([[-.90,-.23],[-.65,-.70],[-.31,-.62],[-.20,-.37],[.07,-.23],[-.05,.04],[-.29,.11],[-.33,.45],[-.52,.27],[-.72,.06]],'#8ed1ae');
 path([[.10,-.48],[.35,-.67],[.80,-.52],[.98,-.25],[.71,.03],[.47,.03],[.44,.33],[.22,.53],[.13,.25],[.23,.07],[.04,-.05]],'#9bd6a5');
 path([[.50,.58],[.62,.39],[.85,.46],[.95,.73],[.65,.81]],'#82bca3');
 for(let i=0;i<5;i++)line([[-1,.22*i-.62],[-.54,.22*i-.73],[-.16,.22*i-.60],[.25,.22*i-.65],[1,.22*i-.49]],'#d8f0e382',.025);
 g.restore();
}
function moonFloor(y,shift=0){
 slope(y,75,3.8,shift*.32,'#7f7397');
 slope(y+78,53,6,shift*.6,'#b19bb0');
 slope(y+155,47,9,shift,'#d7b9b6');
 for(let i=1;i<=9;i++){
  const x=rng(i*18)*W,y2=y+120+rng(i+60)*310,r=12+rng(i+10)*29;
  ellipse(x,y2,r,r*.30,'#bd9eaa');ellipse(x-2,y2-3,r*.78,r*.18,'#937f9b71');
 }
}
function moonTraveler(x,y,s,alt){
 const c=alt?'#f29e78':'#72cbc7';
 g.save();g.translate(x,y);g.scale(s,s);
 ellipse(0,3,56,11,'#38284864');
 line([[-22,-55],[-26,-9]],'#37425d',26);line([[21,-55],[28,-9]],'#37425d',26);
 box(-45,-16,37,16,5,'#262c49');box(12,-16,37,16,5,'#262c49');
 line([[-27,-139],[-54,-101]],c,21);line([[23,-138],[51,-102]],c,21);
 box(-39,-145,78,94,24,c);box(-17,-126,36,29,8,'#3e5c71');dot(-5,-113,4,'#f5d98a');dot(7,-113,4,'#bddfdc');
 dot(0,-173,45,c);dot(0,-173,35,'#202d4d');dot(0,-163,26,'#d89978');dot(-9,-166,3,'#312745');dot(11,-166,3,'#312745');
 line([[-5,-154],[0,-152],[5,-154]],'#70454e',2);ellipse(-14,-188,12,5,'#f7ffeb6b');
 g.restore();
}
function moonRocket(x,y,s,angle,flame,accent){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);
 if(flame>0){
  path([[-24,79],[-17,141+32*flame],[1,185+35*flame],[17,143+22*flame],[24,79]],'#ef866c');
  path([[-14,81],[-7,150+25*flame],[0,162+26*flame],[10,139+17*flame],[14,81]],'#ffe4a4');
 }
 path([[-38,24],[-64,82],[-35,91],[4,63],[34,91],[63,82],[39,25]],accent);
 ellipse(0,0,45,89,'#f7ebe0');path([[-34,-56],[0,-99],[36,-58],[25,-43],[-25,-43]],accent);
 dot(0,-18,25,'#6583a1');dot(0,-18,18,'#334c74');ellipse(-6,-24,9,3,'#d3eef3');
 rect(-30,56,60,15,'#d2b3b7');g.restore();
}
function rabbit(x,y,s,pose){
 g.save();g.translate(x,y);g.scale(s,s);
 ellipse(0,0,39,9,'#49395866');
 dot(32,-28,13,'#f8ebdc');ellipse(0,-25,32,23,'#eadfea');
 ellipse(-14,-86-pose*3,9,31,'#f6eaf0');ellipse(12,-88+pose*3,9,33,'#f6eaf0');
 ellipse(-14,-92-pose*3,4,19,'#dca3b0');ellipse(12,-94+pose*3,4,20,'#dca3b0');
 dot(0,-54,25,'#f6eaf0');dot(-8,-56,2.6,'#3d3046');dot(9,-56,2.6,'#3d3046');ellipse(0,-49,3.8,2.2,'#bc697d');
 ellipse(-20,-5,15,6,'#f6eaf0');ellipse(13,-5,15,6,'#f6eaf0');g.restore();
}
function chiHang(x,y,s,u,accent){
 g.save();g.translate(x,y);g.scale(s,s);
 ellipse(0,0,92,14,'#503b6360');
 path([[-24,-141],[30,-141],[77,-9],[12,2],[-74,-6]],'#906586');
 path([[-29,-133],[10,-123],[26,-15],[-59,-4]],'#be779b');
 const wave=sin(u*8)*21;
 line([[-23,-136],[-75,-114],[-110,-135+wave]],'#ddb1c2',27);
 line([[24,-137],[67,-106],[104,-102]],'#d19bb4',27);
 dot(-116,-133+wave,9,'#d99379');dot(112,-100,9,'#d99379');
 line([[-66,-113],[-46,-81],[23,-66],[68,-35]],accent,7);
 dot(0,-192,41,'#3a2d4e');dot(0,-226,24,'#3a2d4e');dot(19,-225,7,accent);
 ellipse(1,-180,33,35,'#de9d83');path([[-31,-184],[-26,-210],[5,-219],[31,-205],[33,-185],[8,-199],[-13,-196]],'#3a2d4e');
 dot(-10,-178,3,'#3a2d4e');dot(12,-178,3,'#3a2d4e');line([[-4,-164],[1,-161],[7,-163]],'#7a485f',3);
 g.restore();
}
function moonPack(t){
 const stage=lunarMarks.findLastIndex((v,i)=>i<5&&t>=v);
 const u=clamp((t-lunarMarks[stage])/(lunarMarks[stage+1]-lunarMarks[stage]));
 const {pack,storyId}=P.scenePack, story=pack.stories.find(x=>x.id===storyId), shot=story.shots[stage];
 if(P.visualStyle==='anime-ink'){inkMoon(t,stage,u,shot);return;}
 if(P.visualStyle==='retro-cel'){retroLunar(t,stage,u,shot);return;}
 const c=pack.accent, drift=smooth(u);
 starField(u);
 if(shot.act==='moon-pad'){
  lunarDisc(576+u*10,217,70);slope(806,105,4,drift*40,'#34405d');slope(945,65,14,0,'#26324d');
  path([[35,1090],[271,982],[650,986],[718,1108]],'#49516a');
  line([[113,1078],[266,1006],[637,1005]],'#bba88a',5);moonRocket(510,827,1.03,0,0,c);
  moonTraveler(180,1016,.82,0);moonTraveler(275,1036,.84,1);
 }else if(shot.act==='moon-flight'){
  lunarDisc(557,318,80+35*drift);risingEarth(82,994,177-54*drift);
  for(let i=0;i<12;i++){
   const x=rng(i+84)*W,y=(rng(i*12+2)*1150+u*220)%1150;
   line([[x,y],[x-34,y+47]],'#eadcf64f',2);
  }
  const angle=mix(.34,.66,drift);
  moonRocket(176+325*drift,812-267*drift,1.63,angle,.32+.42*sin(u*31)**2,c);
 }else if(shot.act==='moon-landing'){
  risingEarth(578,415,61);moonFloor(720,drift*20);
  const h=mix(541,779,smooth(u*1.5)), aftermath=smooth((u-.43)*3);
  for(let i=1;i<14;i++)ellipse(386+(rng(i)*2-1)*(34+afterglow(i,u)*90),872+rng(i*9)*40,7+rng(i+30)*20,5,'rgba(252,224,208,'+(.25*Math.sin(Math.PI*aftermath))+')');
  moonRocket(386,h,1.08,0,Math.max(0,1-u*1.6),c);
  g.save();g.globalAlpha=smooth((u-.48)*3);moonTraveler(223,972,.74,0);moonTraveler(484,986,.69,1);g.restore();
 }else if(shot.act==='moon-greeting'){
  moonFloor(757,10+u*12);
  box(188,489,344,377,30,'#a9718c');
  box(222,532,278,329,24,'#272944');
  path([[144,519],[216,473],[352,438],[507,471],[575,512],[539,525],[177,534]],'#6e506f');
  for(const x of [191,527]){
   const sway=sin(u*5+x)*6;
   line([[x,526],[x+sway,602]],'#b399a5',2);ellipse(x+sway,625,24,33,c);line([[x+sway-10,651],[x+sway+9,651]],'#9b6d68',5);
  }
  moonTraveler(112,968,.77,0);chiHang(381,971,1.45,u,c);moonTraveler(609,967,.78,1);
  rabbit(473,972,1.31,sin(u*6));
 }else if(shot.act==='moon-rabbit'){
  risingEarth(582,337,73);moonFloor(640,120*drift);
  const x=296+158*drift, y=875-44*Math.abs(sin(u*12));
  for(let i=0;i<5;i++)ellipse(x-i*35-44,886+i*5,10,4,'#a785ad');
  moonTraveler(152+84*drift,979,.79,0);moonTraveler(53+99*drift,964,.64,1);rabbit(x,y,1.82,sin(u*12));
 }else if(shot.act==='moon-earth'){
  risingEarth(464,582-241*smooth(u/.75),130+22*drift);moonFloor(711,38*drift);
  moonTraveler(251,926,.99,0);moonTraveler(408,939,1.04,1);rabbit(511,944,1.02,sin(u*6));
 }
 vignette();top(stage+1,P.stops[stage]);
 if(stage===0){
  wrap(P.title.toLocaleUpperCase('vi'),602,75,'Noto Serif').forEach((line,i)=>fit(line,52,365+i*89,75,cream,'Noto Serif','left',609));
  fit(P.tagline,57,552,26,c,'Noto Sans','left',609);
 }else if(stage===4&&t>ClipDialogue.marks.pack[5]){
  g.save();g.globalAlpha=smooth((u-.56)*5);
  box(45,981,630,148,21,'#24213ce6');fit(P.ending,360,1045,43,cream,'Noto Serif','center',576);
  fit(P.outro,360,1091,23,c,'Noto Sans','center',575);g.restore();
 }else{
  const line=stage===1?0:stage===2?(t<ClipDialogue.marks.pack[2]?1:2):stage;
  const who=line===1||line===4?1:0;
  cap(P.names[who],spoken(line),null,c);
 }
}
// Original retro cel treatment: simple ink contours, oversized props, elastic poses.
const celInk='#352d43',celTan='#efc58f',celDark='#a86561',celCream='#fff3c9',celTeal='#5eb7a3',celRust='#eb8559',celBlue='#688bb4';
function celPath(points,c,width=6){
 path(points,c);line([...points,points[0]],celInk,width);
}
function celOval(x,y,rx,ry,c,width=5){
 g.beginPath();g.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,Math.PI*2);
 fill(c);g.fill();g.lineWidth=width;g.strokeStyle=celInk;g.stroke();
}
function celOutline(x,y,w,h,r,c,width=6){
 box(x,y,w,h,r,c);g.strokeStyle=celInk;g.lineWidth=width;g.stroke();
}
function celFigure(x,y,scale,index,expression,stretch=0){
 const suit=index?celRust:celTeal;
 g.save();g.translate(x,y);g.scale(scale*(1-stretch*.33),scale*(1+stretch));
 ellipse(0,4,52,9,'#46354c48');
 for(const side of [-1,1]){
  line([[side*19,-59],[side*27,-10]],celInk,27);
  line([[side*19,-59],[side*27,-12]],celBlue,16);
  celOutline(side===-1?-46:12,-17,35,17,8,'#4b4561',4);
  const hand=index===1?-1:1, lift=side===hand?65*Math.max(0,expression):0;
  line([[side*24,-132],[side*52,-103-lift]],celInk,20);
  line([[side*24,-132],[side*52,-103-lift]],suit,11);
  celOval(side*54,-102-lift,10,10,celCream,4);
 }
 celOutline(-40,-150,80,105,26,suit,7);
 celOutline(-20,-125,40,33,8,'#f1d69e',4);celOval(-7,-109,4,4,celDark,2);celOval(7,-109,4,4,celBlue,2);
 celOval(0,-185,51,56,suit,7);celOval(0,-181,39,40,'#fdd7a9',5);
 const eye=10+8*Math.max(0,expression);
 for(const side of [-1,1]){
  celOval(side*14,-189,9,eye,celCream,2.5);dot(side*14+side*1.5,-188,4.6,celInk);
 }
 if(expression>.28)celOval(0,-157,10+expression*4,7+expression*11,'#704454',4);
 else line([[-13,-160],[0,-155],[11,-160]],celInk,4);
 g.restore();
}
function celShip(x,y,scale,tilt,thrust,accent){
 g.save();g.translate(x,y);g.rotate(tilt);g.scale(scale,scale);
 if(thrust>0){
  celPath([[-22,52],[-31,106],[-6,91],[0,146+thrust*48],[19,110],[29,119],[22,53]],'#ef965d',3);
  path([[-9,54],[0,119+thrust*16],[14,51]],celCream);
 }
 celPath([[-34,7],[-65,71],[-41,73],[-7,54],[14,55],[57,82],[80,72],[38,-3]],accent);
 celOval(0,-17,46,83,celCream,7);
 celPath([[-35,-62],[0,-112],[38,-63],[6,-59]],accent,5);
 celOval(0,-23,27,28,celBlue,6);ellipse(-7,-30,9,5,'#d4ebdf');
 celOutline(-30,49,56,16,5,celDark,4);
 g.restore();
}
function celBurst(x,y,n,accent){
 const points=[];
 for(let i=0;i<24;i++){const a=i*Math.PI/12, r=i%2?n*.58:n*(.86+.15*sin(i));points.push([x+cos(a)*r,y+sin(a)*r]);}
 celPath(points,accent,4);
}
function retroLunar(t,stage,u,shot){
 const a=smooth(u), pop=sin(Math.PI*smooth((u-.18)*2.1)), sky=grad(0,0,0,960,[[0,'#443d67'],[1,'#827ca7']]);
 rect(0,0,W,H,sky);
 for(let i=1;i<29;i++){const x=35+rng(i*31)*650,y=145+rng(i*11)*600;dot(x,y,i%7?2:4,i%7?'#ddcbad':'#fff3c9');}
 if(shot.act==='moon-flight'){
  celOval(525,305,102,102,'#f9d79e');
  g.save();g.globalAlpha=.8;
  for(let i=0;i<12;i++){const x=(rng(i*19)*850+u*340)%850-75,y=(rng(i*7)*1150+u*300)%1150;line([[x,y],[x-42,y+71]],i%3?celCream:'#ffb88a',i%3?3:8);}
  g.restore();
  celBurst(181+310*a,730-190*a,210+30*pop,'#e4a77e');
  celShip(158+342*a,766-232*a,1.87+pop*.34,.49+.13*a,.43+sin(u*43)**2*.4,celRust);
 }else{
  celPath([[0,789],[154,738],[352,748],[489,699],[720,741],[720,1280],[0,1280]],'#c99388',5);
  celPath([[0,885],[225,839],[510,771],[720,808],[720,1280],[0,1280]],celTan,6);
  for(let i=0;i<5;i++)line([[0,930+i*87],[720,841+i*61]],'#865c6770',3);
  for(let i=0;i<6;i++)line([[355+i*22,803],[-80+i*192,1280]],'#865c6760',3);
  if(shot.act==='moon-pad'){
   celOval(582,215,75,75,'#f9d79e');celOval(604,218,11,5,'#d9a78b',2);
   celPath([[322,922],[509,850],[663,869],[691,952],[452,991]],celBlue);
   celShip(508,802,1.27,.03,0,celRust);
   celFigure(176,979,.89,0,.05,0);celFigure(284,986,.94,1,.27,.04*sin(u*10));
  }else if(shot.act==='moon-landing'){
   celOval(547,298,63,63,celBlue);celOval(570,282,16,6,celTeal,3);
   const squash=-.23*Math.exp(-(((u-.60)*13)**2)), impact=smooth((u-.48)*5)*(1-smooth((u-.72)*3));
   if(impact>.05){
    g.save();g.globalAlpha=impact;celBurst(373,875,203,celCream);g.restore();
   }
   g.save();g.translate(373,540+252*smooth(u/.61));g.scale(1-squash*.63,1+squash);
   celShip(0,0,1.45,0,Math.max(0,1-u*1.65),celRust);g.restore();
   celFigure(143,1010,.84,0,pop*.9,pop*.13);celFigure(570,1001,1.02,1,pop*.81,-pop*.11);
  }else if(shot.act==='moon-greeting'){
   celOutline(282,565,173,331,20,'#a8769e',8);
   celPath([[165,590],[276,503],[455,498],[552,583],[493,606],[218,612]],celBlue);
   for(const x of [232,497]){
    line([[x,607],[x,653]],celInk,4);celOval(x,666,21,34,celRust,4);
   }
   chiHang(375,958,1.47,u,'#ffe3a7');
   const hop=.6+.4*sin(u*16);rabbit(508,975-32*hop,1.64,hop);
   celFigure(112,991,.74,0,pop*.91,pop*.12);celFigure(643,990,.76,1,pop*.8,-pop*.11);
  }else if(shot.act==='moon-rabbit'){
   const x=239+a*260,y=909-126*Math.abs(sin(u*11));
   celBurst(x,y-30,104+pop*16,'#fadc9e');rabbit(x,y,1.57,sin(u*11));
   celFigure(115+a*96,994,.94,0,pop*.81,pop*.15);celFigure(532+a*95,965,.79,1,pop*.68,-pop*.07);
  }else{
   risingEarth(483,650-281*smooth(u*.94),119+47*a);
   g.strokeStyle=celInk;g.lineWidth=6;g.beginPath();g.arc(483,650-281*smooth(u*.94),119+47*a,0,Math.PI*2);g.stroke();
   celFigure(202,967,1.04,0,.41+.44*pop,.06*pop);celFigure(426,985,1.10,1,.34+.4*pop,-.06*pop);rabbit(549,982,1.40,sin(u*8));
  }
 }
 top(stage+1,P.stops[stage]);
 if(stage===0){
  const title=wrap(P.title.toLocaleUpperCase('vi'),597,66,'Noto Serif');
  title.forEach((phrase,i)=>celText(phrase,360,349+i*86,69,celCream,600));
  celText(P.tagline,360,531,29,celCream,590);
 }else if(stage===4&&t>ClipDialogue.marks.pack[5]){
  celOutline(47,974,626,142,26,'#f8d6a0',7);
  fit(P.ending,360,1038,39,celInk,'Noto Serif','center',565);
  fit(P.outro,360,1085,23,celInk,'Noto Sans','center',560);
 }else{
  const idx=stage===1?0:stage===2?(t<ClipDialogue.marks.pack[2]?1:2):stage;
  const who=ClipDialogue.cue(P,idx).speaker;
  celOutline(54,982,612,149,30,celCream,6);
  txt(P.names[who].toLocaleUpperCase('vi'),80,1018,21,celDark);
  wrap(spoken(idx),545,30).forEach((phrase,i)=>fit(phrase,80,1060+i*34,30,celInk,'Noto Sans','left',550));
 }
}
function celText(s,x,y,n,c,max){
 g.font='700 '+n+'px "Noto Serif"';
 const sz=Math.min(n,n*max/Math.max(1,g.measureText(s).width));
 g.font='700 '+sz+'px "Noto Serif"';g.textAlign='center';g.textBaseline='alphabetic';
 g.strokeStyle=celInk;g.lineWidth=10;g.lineJoin='round';g.strokeText(s,x,y);
 fill(c);g.fillText(s,x,y);
}

// Original anime-inspired staging: deep ink shadows, cyan key light and violet accents.
const inkNavy='#101630',inkLine='#080c21',inkViolet='#a86aff',inkCyan='#62d9f2';
function inkPoly(pts,color,width=3,stroke=inkLine){
 path(pts,color);
 if(width)line([...pts,pts[0]],stroke,width);
}
function inkPilot(x,y,s,alt,u,look=1){
 const move=sin(u*7)*3, jacket=alt?'#33314f':'#202d49', edge=alt?'#d08cff':'#76d6ef',tone=alt?'#e1af96':'#ecd0b4';
 g.save();g.translate(x,y+move);g.scale(s*look,s);
 inkPoly([[-106,107],[-96,48],[-68,24],[-39,14],[-33,-14],[38,-16],[49,9],[94,37],[114,112]],jacket,4);
 inkPoly([[-93,54],[-39,21],[24,16],[63,39],[3,56],[-19,101],[-70,102]],'#111a32');
 inkPoly([[43,22],[99,41],[107,79],[73,61],[33,68],[60,47]],alt?'#514368':'#345172',2);
 inkPoly([[-36,-25],[-36,5],[-49,24],[-9,38],[49,12],[38,-25]],'#a16a78',4);
 line([[-37,-4],[-15,15],[25,8]],'#763e63',2);
 const skin=[[-64,-123],[-38,-153],[19,-160],[55,-145],[73,-110],[68,-68],[58,-38],[34,-16],[8,-9],[-14,-20],[-35,-43],[-52,-66]];
 inkPoly(skin,tone,4);
 inkPoly([[-63,-124],[-30,-152],[-26,-122],[-42,-103],[-30,-68],[-12,-48],[-2,-23],[-15,-21],[-36,-44],[-51,-62]],'#ae7982',0);
 inkPoly([[26,-151],[49,-147],[70,-109],[66,-72],[58,-50],[63,-87]],'#fff4d7',0);
 const far=[[-41,-92],[-35,-100],[-13,-94],[-10,-87],[-26,-87]];
 const near=[[10,-97],[33,-105],[61,-99],[57,-89],[34,-85],[15,-89]];
 inkPoly(far,'#f7eff6',2.4);inkPoly(near,'#f7eff6',2.8);
 const focus=1+.7*sin(u*9);
 ellipse(-22+focus,-92,3.3,4,'#28324e');ellipse(38+focus,-95,5.4,6.2,alt?'#705084':'#344964');
 dot(40+focus,-98,1.3,'white');
 line([[-44,-108],[-27,-112],[-13,-102]],inkLine,4);
 line([[10,-109],[36,-119],[62,-110]],inkLine,4);
 line([[2,-94],[-5,-69],[8,-66]],'#a36975',2);
 inkPoly([[7,-46],[17,-48],[37,-46],[33,-40-sin(u*14)*2],[15,-39]],'#673d51',2);
 const hair=alt?[
  [-73,-72],[-91,-118],[-76,-162],[-49,-185],[-10,-194],[36,-186],[78,-160],[85,-125],[74,-76],[61,-130],[47,-144],[14,-121],[9,-145],[-32,-100],[-31,-139],[-50,-109]
 ]:[
  [-69,-62],[-86,-112],[-94,-141],[-74,-156],[-64,-185],[-30,-184],[-5,-205],[25,-189],[62,-189],[61,-173],[91,-151],[98,-121],[73,-76],[68,-121],[56,-147],[43,-122],[52,-153],[6,-111],[17,-151],[-16,-123],[-24,-154],[-53,-114]
 ];
 inkPoly(hair,alt?'#383451':'#141d34',4);
 line([[-74,-145],[-48,-162],[-10,-169],[23,-177]],alt?'#876c9b':'#34496e',5);
 line([[38,-175],[66,-159],[79,-135]],edge,3);
 line([[67,-75],[58,-45],[39,-24]],edge+'b7',2.3);
 inkPoly([[-55,10],[-38,21],[-11,48],[-66,49],[-74,25]],'#1a213b',3);
 inkPoly([[68,2],[85,20],[67,58],[10,75],[17,48]],'#1a233e',3);
 line([[-9,82],[39,79],[71,58]],edge,2.8);dot(55,67,4.4,'#eac78e');
 g.restore();
}
function inkStreaks(u,centerX,centerY,palette=inkViolet){
 for(let i=0;i<44;i++){
  const a=rng(i+20)*Math.PI*2,d=(rng(i*61+13)*840+u*(165+i%6*42))%860+94,len=22+rng(i*9+2)*110;
  const x=centerX+cos(a)*d,y=centerY+sin(a)*d;
  line([[x,y],[x+cos(a)*len,y+sin(a)*len]],i%7===0?'#e8d5ff85':palette+'5a',i%7===0?3:1.6);
  if(i%6===0){
   g.save();g.translate(x,y);g.rotate(a);ellipse(0,0,12+rng(i+5)*21,3+rng(i+86)*6,palette+'b8');g.restore();
  }
 }
}
function inkMoon(t,stage,u,shot){
 const a=smooth(u), pulse=sin(Math.PI*smooth((u-.24)*2)), horizon=shot.act==='moon-greeting'||shot.act==='moon-rabbit'?704:756;
 rect(0,0,W,H,grad(0,0,650,960,[[0,'#111c36'],[.52,'#18334b'],[1,'#32194a']]));
 for(let i=1;i<=45;i++){
  const x=rng(i*4+3)*W,y=rng(i*7+44)*735;
  dot(x,y,i%9===0?2.7:1,'rgba(177,228,255,'+(.3+.22*sin(i+u*6))+')');
 }
 if(shot.act!=='moon-flight'){
  inkPoly([[0,horizon+44],[106,horizon-8],[234,horizon+12],[444,horizon-42],[720,horizon+16],[720,H],[0,H]],'#372e55',3);
  inkPoly([[0,horizon+203],[228,horizon+79],[482,horizon+43],[720,horizon+150],[720,H],[0,H]],'#594165',3);
  for(let i=0;i<7;i++){const dx=rng(i*13+9)*580,dy=horizon+92+i*49;
   line([[dx,dy],[dx+48,dy-17],[dx+113,dy-22]],'#9a77ad56',2);}
 }
 if(shot.act==='moon-pad'){
  g.save();g.globalAlpha=.83;lunarDisc(540,281,119);g.restore();
  g.save();g.translate(12,475);g.transform(.90,-.05,-.43,.75,75,16);
  inkPoly([[0,520],[200,400],[540,402],[650,580]],'#233f59',5);
  line([[20,519],[202,420],[557,422]],inkCyan+'a0',3);g.restore();
  celShip(504,845,.97,.06,0,'#6caabe');
  inkPilot(168,934,1.44,0,u);inkPilot(305,978,1.29,1,u,-1);
 }else if(shot.act==='moon-flight'){
  inkStreaks(u,420,570,inkCyan);
  lunarDisc(550,441,65+70*a);
  const push=2.10+.43*a;inkPilot(207-35*a,612+55*a,push,0,u);
  inkPoly([[0,726],[720,654],[720,677],[0,752]],'#cceef2',0);
  inkPoly([[0,742],[720,668],[720,H],[0,H]],'#15122f',0);
  g.save();g.beginPath();g.moveTo(0,748);g.lineTo(720,675);g.lineTo(720,H);g.lineTo(0,H);g.clip();
  inkStreaks(u+.23,410,850);celShip(520+104*a,897-108*a,.96,.7,.45+sin(u*24)**2*.4,'#9d94e9');g.restore();
 }else if(shot.act==='moon-landing'){
  inkStreaks(u,412,650);
  celShip(389,512+285*smooth(u/.68),1.30+u*.29,-.07*Math.cos(u*17),Math.max(0,1-u*1.46),'#ada8f4');
  g.save();g.globalAlpha=pulse*.75;
  for(let i=0;i<10;i++){
   const dx=(rng(i*17+4)-.5)*(95+250*a), y=867+rng(i+9)*32;
   inkPoly([[379+dx-52,y],[382+dx-9,y-21],[376+dx+42,y-10],[379+dx+59,y+12]],i%2?'#7869ab':'#a995d3',0);
  }g.restore();
  inkPilot(130,976,1.02,0,u);inkPilot(620,943,1.12,1,u,-1);
 }else if(shot.act==='moon-greeting'){
  const halo=g.createRadialGradient(418,574,30,418,574,420);
  halo.addColorStop(0,'#c290ff58');halo.addColorStop(1,'#45385600');rect(0,170,720,880,halo);
  inkPoly([[190,617],[249,485],[465,463],[555,587],[478,620],[269,638]],'#42375e',5);
  line([[231,603],[270,552],[454,532],[516,583]],'#b08dd9',4);
  chiHang(404,934,1.58,u,'#ddd2fe');
  inkPilot(105,956,1.01,0,u);inkPilot(627,935,1.26,1,u,-1);
  rabbit(515,962-18*Math.abs(sin(u*12)),1.24,sin(u*12));inkStreaks(u*.53,447,702);
 }else if(shot.act==='moon-rabbit'){
  inkStreaks(u,408,771);
  rabbit(280+224*a,930-86*Math.abs(sin(u*10)),1.64,sin(u*10));
  inkPilot(105+167*a,964,1.28,0,u);inkPilot(627,968,1.04,1,u,-1);
 }else{
  risingEarth(449,602-239*a,137+46*a);
  g.save();g.globalAlpha=.48;inkStreaks(u*.83,473,462);g.restore();
  inkPilot(242,1008,1.75,0,u);inkPilot(556,1032,1.59,1,u,-1);rabbit(394,964,1.11,sin(u*8));
 }
 vignette();top(stage+1,P.stops[stage]);
 if(stage===0){
  const v=grad(0,265,0,579,[[0,'#0a142700'],[.35,'#0a1427be'],[.82,'#0a1427c5'],[1,'#0a142700']]);rect(0,265,W,314,v);
  wrap(P.title.toLocaleUpperCase('vi'),610,70,'Noto Serif').forEach((s,i)=>celText(s,360,366+i*86,73,'#effaff',603));
  fit(P.tagline,360,532,26,'#aeeeff','Noto Sans','center',573);
 }else if(stage===4&&t>ClipDialogue.marks.pack[5]){
  inkPoly([[61,979],[674,979],[654,1111],[41,1111]],'#18223fe8',3,inkViolet+'bb');
  fit(P.ending,360,1041,41,'#f7e8ff','Noto Serif','center',566);fit(P.outro,360,1085,22,'#d2b6f6','Noto Sans','center',546);
 }else{
  const idx=stage===1?0:stage===2?(t<ClipDialogue.marks.pack[2]?1:2):stage;
  cap(P.names[ClipDialogue.cue(P,idx).speaker],spoken(idx),null,idx%2?inkViolet:inkCyan);
 }
}

// Original keyframes in a sports-photo album layout. Motion and notes are drawn locally.
const albumActs=['gym-hook','gym-rally','gym-slide','gym-rescue','gym-payoff','gym-end'];
const albumMedia=new Map();
window.loadAlbum=()=>Promise.all(albumActs.map(name=>new Promise((resolve,reject)=>{
 const img=new Image();
 img.onload=()=>{albumMedia.set(name,img);resolve();};img.onerror=reject;
 img.src='/clip-studio/album/'+name+'.webp';
})));
function photoCrop(img,x,y,w,h,zoom=1,fx=.5,fy=.5){
 const ratio=Math.max(w/img.naturalWidth,h/img.naturalHeight)*zoom;
 const iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio;
 g.drawImage(img,x-(iw-w)*fx,y-(ih-h)*fy,iw,ih);
}
function photoCard(img,x,y,w,h,zoom=1,fx=.5,fy=.5,angle=0){
 g.save();g.translate(x+w/2,y+h/2);g.rotate(angle);
 rect(-w/2-7,-h/2-7,w+14,h+14,'#fff5e6');g.beginPath();g.rect(-w/2,-h/2,w,h);g.clip();
 photoCrop(img,-w/2,-h/2,w,h,zoom,fx,fy);g.restore();
}
function sketch(x,y,s,c,mode='star'){
 g.save();g.translate(x,y);g.scale(s,s);
 if(mode==='heart'){
  g.beginPath();g.moveTo(0,12);g.bezierCurveTo(-34,-12,-39,-24,-18,-28);g.quadraticCurveTo(-6,-28,0,-14);g.quadraticCurveTo(13,-34,26,-23);g.bezierCurveTo(44,-15,13,4,0,12);g.strokeStyle=c;g.lineWidth=3;g.stroke();
 }else for(let i=0;i<4;i++){const a=i*Math.PI/4;line([[-16*cos(a),-16*sin(a)],[16*cos(a),16*sin(a)]],c,2.2);}
 g.restore();
}
function albumNote(s,x,y,angle=0){
 g.save();g.translate(x,y);g.rotate(angle);
 g.font='italic 700 30px "Noto Serif"';const w=Math.min(600,g.measureText(s).width+36);
 path([[-10,-31],[w-11,-35],[w-6,16],[-13,15]],'#fffaecd9');
 fit(s,5,2,29,'#34282a','Noto Serif','left',w-24);g.restore();
}
function photoStory(t){
 const stage=t<4?0:t<8?1:t<13?2:t<17?3:4;
 const u=clamp((t-lunarMarks[stage])/(lunarMarks[stage+1]-lunarMarks[stage]));
 const {pack,storyId}=P.scenePack;
 const act=pack.stories.find(x=>x.id===storyId).shots[stage].act;
 const last=t>ClipDialogue.marks.gym[5],img=albumMedia.get(last?'gym-end':act);
 if(!img){rect(0,0,W,H,'#241b22');fit('Chưa tải được ảnh của cảnh này.',360,635,39,cream,'Noto Serif','center',640);return;}
 g.save();g.filter='blur(22px) brightness(.58)';photoCrop(img,-28,-28,776,1336,1.04,.5,.48);g.restore();
 rect(0,0,W,H,grad(0,0,0,H,[[0,'#180d1e25'],[.55,'#362a3420'],[1,'#170f1fce']]));
 const ease=smooth(u), nudge=sin(u*Math.PI)*7;
 if(stage===0){
  photoCard(img,30,138,660,774,1.04+ease*.15,.53,.46,-.021+ease*.009);
  const alpha=smooth((u-.17)*3.5);
  g.save();g.globalAlpha=.7+.3*alpha;
  albumNote(P.stops[0].toLocaleUpperCase('vi'),86,801,-.08);
  line([[509,302],[586,339],[590,364]],'#fff4e0',5);line([[572,352],[589,364],[601,344]],'#fff4e0',5);
  sketch(611-nudge,236,.9,'#ffeade');g.restore();
 }else if(stage===1){
  photoCard(img,39,176,642,665,1.02+ease*.12,.5,.49,.014);
  albumNote(P.stops[1],86,231,-.075);
  line([[92,854],[231,847],[298,860]],'#fdd9be',5);sketch(599,801,.73,'#f8e7db');
 }else if(stage===2){
  photoCard(img,40,156,640,741,1.08+ease*.105,.49,.49,-.016);
  const trail=38+ease*57;line([[576,539],[586+trail*.37,561],[620+trail*.3,564]],'#fcdec8',3);
  sketch(593+ease*36,526,.65,'#ffedd3');albumNote(P.stops[2],74,222,-.04);
 }else if(stage===3){
  photoCard(img,32,160,656,741,1.10+ease*.105,.51,.45,.02);
  g.save();g.globalAlpha=smooth((u-.42)*3);sketch(586,347,.94,'#ffdfc9','heart');sketch(632,307,.60,'#ffdfc9','heart');g.restore();
 }else{
  photoCard(img,43,156,634,743,1.03+ease*.1,.49,.48,-.012);
  sketch(603,235,.66,'#fff3e4','heart');
  sketch(647,202,.48,'#fff3e4','heart');
 }
 fit(P.names.join(' & ').toLocaleUpperCase('vi')+'  /  NHẬT KÝ SÂN CẦU',44,70,18,'#ffe9d9','Noto Sans','left',544);
 txt(String(stage+1).padStart(2,'0')+' / 05',672,70,17,'#ffe9d9','Noto Sans','right',700);
 if(last){
  box(37,965,646,155,22,'#fff3e6');
  fit(P.ending,360,1026,40,'#392b31','Noto Serif','center',590);
  fit(P.outro,360,1081,19,'#824b64','Noto Sans','center',590);
 }else{
  const i=stage,cue=ClipDialogue.cue(P,i),who=P.names[cue.speaker];
  box(47,968,626,148,23,'#fff1e3');
  txt(who.toLocaleUpperCase('vi'),75,1012,20,cue.speaker?'#9b4737':'#3c607e');
  wrap(spoken(i),563,31).forEach((s,j)=>fit(s,75,1054+33*j,31,'#3b2b33','Noto Sans','left',563));
 }
}

function afterglow(i,u){return rng(i+37)*smooth(u*2);}

window.DUR=26;window.READY=false;
window.render=(time)=>{if(!P)return;const t=clamp(time/P.duration)*26;T=t;g.clearRect(0,0,W,H);if(P.visualStyle==='photo-album')photoStory(t);else if(P.scenePack)moonPack(t);else if(P.theme==='oncall')oncall(t);else if(t<4)scene1(t);else if(t<8)scene2(t);else if(t<13)scene3(t);else if(t<17)scene4(t);else scene5(t);grain();const f=clamp((t-25.45)/.55)*.83;if(f>0)rect(0,0,W,H,'rgba(15,36,39,'+f+')')};
document.fonts.ready.then(()=>{window.READY=true});

})();

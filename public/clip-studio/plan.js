'use strict';
(()=>{
const themes=['mountain','coast','city','forest','oncall'], weathers=['fog','rain','clear'], props=['coffee','map','lantern'], rides=['motorbike','walk'];
const tuples={stops:5,lines:5,names:2};
const defaults={
 title:'Đi phượt săn mây',tagline:'Hai đứa. Một chiếc xe. Một lời hứa.',theme:'mountain',weather:'fog',prop:'coffee',ride:'motorbike',duration:26,names:['Nam','Bình'],
 stops:['Khởi hành','Lên đèo','Tới điểm ngắm','Chờ thêm chút','Mây tan'],
 lines:['Đi sớm là thấy biển mây.','Biển mây đâu?','Chắc… mình đang ở trong biển.','Thôi. Uống miếng cà phê đã.','Ê Bình, nhìn kìa.'],
 ending:'May mà mình đợi.',outro:'Về kể là tụi mình săn mây thành công.'};
const baseField={title:42,tagline:72,ending:48,outro:75,names:16,stops:31,lines:96};
const trim=(v,max)=>typeof v==='string'?[...v.replace(/[\s\u0000-\u001f]+/g,' ').trim()].slice(0,max).join(''):'';
function clean(p){
  if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Kịch bản phải là một đối tượng JSON.');
  const d={};
  for(const key of ['title','tagline','ending','outro']) d[key]=trim(p[key],baseField[key])||defaults[key];
  for(const [k,v] of Object.entries(tuples))d[k]=Array.from({length:v},(_,i)=>trim(p[k]?.[i],baseField[k])||defaults[k][i]);
  for(const [k,v] of Object.entries({theme:themes,weather:weathers,prop:props,ride:rides}))d[k]=v.includes(p[k])?p[k]:defaults[k];
  d.duration=Number.isFinite(p.duration)?Math.max(15,Math.min(40,Math.round(p.duration))):26;
  return d;
}
const captions={
 oncall:{tag:'Điện thoại rung. Ca trực bắt đầu.',stops:['Ca trực nửa đêm','Điện thoại báo động','Mở dashboard','Dọn ổ đĩa','Server đã lên'],lines:['Bình ơi, server vừa mất tín hiệu!','Disk đầy rồi. Log vẫn đang ghi.','Khoanh đúng log cũ nhé.','Xong. Khởi động lại dịch vụ.', 'Dashboard xanh rồi!'],end:'Server lên. Tao chưa ngủ.',out:'23 thông báo sinh ra vì một ổ đĩa đầy.'},
 mountain:{tag:'Hai đứa. Một chiếc xe. Một lời hứa.',stops:['Khởi hành','Lên đèo','Tới điểm ngắm','Dừng nghỉ','Trên đỉnh'],lines:['Đi sớm là thấy biển mây.','Biển mây đâu?','Chắc… mình đang ở trong biển.','Thôi. Nghỉ một chút đã.','Ê, nhìn kìa!'],end:'May mà mình đợi.',out:'Tụi mình có chuyện để kể rồi.'},
 coast:{tag:'Theo con đường có gió mặn.',stops:['Rời phố','Đường ven biển','Bờ biển vắng','Dừng chân','Biển thức giấc'],lines:['Đi xuống hết con dốc là thấy biển.','Có nghe tiếng sóng không?','Nghe. Cả tiếng bụng tao nữa.','Ngồi lại một chút đi.','Nhìn vệt nắng trên mặt nước kìa.'],end:'Một sáng ở biển.',out:'Chuyến sau vẫn đi sớm nhé.'},
 forest:{tag:'Đi chậm lại để nghe tiếng rừng.',stops:['Vào rừng','Qua lối nhỏ','Lạc một nhịp','Dừng chân','Khoảng trời mở'],lines:['Đi theo dấu đường, đừng rẽ vội.','Đường này đúng không vậy?','Đứng yên. Nghe tiếng chim kìa.','Nghỉ một chút rồi xem lại.','Bên kia hàng cây có ánh sáng!'],end:'Chậm mà tới.',out:'Về rồi vẫn nhớ tiếng rừng.'},
 city:{tag:'Một vòng qua những con phố chưa tỉnh.',stops:['Ra phố','Qua dãy đèn','Góc phố vắng','Tạt vào nghỉ','Thành phố thức giấc'],lines:['Giờ này phố vẫn còn ngủ.','Vậy mà quán kia sáng đèn rồi.','Chắc người ta dậy sớm hơn mình.','Dừng đây một chút nha.','Nắng tới trước cả tiếng còi xe.'],end:'Phố vừa thức.',out:'Có những buổi sáng đáng để đi một vòng.'}
};
function rule(prompt,selectedTheme){
 const s=prompt.toLowerCase();
 const theme=themes.includes(selectedTheme)?selectedTheme:/server|máy chủ|on[ -]?call|dashboard/.test(s)?'oncall':/bãi biển|bờ biển|ven biển|sóng biển|hải đăng|biển lúc|ra biển/.test(s)?'coast':/rừng|cắm trại|trekking/.test(s)?'forest':/thành phố|phố đêm|đô thị|qua phố|phố cổ/.test(s)?'city':'mountain';
 const b=captions[theme];
 const quoted=[...prompt.matchAll(/["“]([^"”]{1,120})["”]/gu)].map(x=>x[1]);
 const find=(key)=>prompt.match(new RegExp('(?:^|\\n)\\s*(?:'+key+')\\s*:\\s*([^\\n]+)','iu'))?.[1];
 const simpleTopic=prompt.split(/[.!,;\n]/u)[0].replace(/^(hãy\s+)?(?:làm|tạo|dựng|gen)(?:\s+(?:cho\s+)?(?:tao|mình|tôi))?\s+(?:một\s+)?(?:clip|video)(?:\s+(?:2d|dọc))?(?:\s+về)?\s*/iu,'').trim();
 const title=find('tiêu đề|tựa')??(simpleTopic.length>=5&&simpleTopic.length<=35?simpleTopic[0].toLocaleUpperCase('vi')+simpleTopic.slice(1):({mountain:'Đi phượt săn mây',forest:'Qua một cánh rừng',city:'Phố chưa thức',oncall:'Nửa đêm, server báo sập',coast:'Theo đường ra biển'}[theme]));
 const found=prompt.match(/(?:hai bạn tên|hai nhân vật tên|tên là)\s+([\p{L}]+)\s+(?:và|&)\s+([\p{L}]+)/iu);
 const duration=prompt.match(/\b(\d{2})\s*(?:giây|s\b)/iu);
 return clean({title,tagline:find('mở đầu')||b.tag,theme,
  weather:/mưa|mua nhe/.test(s)?'rain':/nắng|trời quang|không sương/.test(s)&&!/mây|sương mù/.test(s)?'clear':'fog',
  prop:/bản đồ|ban do/.test(s)?'map':/đèn lồng|đèn pin|đèn dầu/.test(s)?'lantern':'coffee',ride:/đi bộ|leo núi|trekking/.test(s)?'walk':'motorbike',
  duration:duration?+duration[1]:26,names:found?found.slice(1,3):defaults.names,stops:b.stops,lines:b.lines.map((l,i)=>find('thoại '+(i+1))||quoted[i]||l),ending:find('kết|câu kết')||b.end,outro:b.out});
}
const planner={defaults,clean,rule};
if(typeof module==='object'&&module.exports)module.exports=planner;
else window.ClipPlanner=planner;
})();

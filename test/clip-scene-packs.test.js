'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {validate,select,cleanPlan}=require('../public/clip-studio/scene-packs');
const {defaults}=require('../public/clip-studio/plan');
const input=require('../public/clip-studio/packs/cung-trang.json'),moon=validate(input);
test('Rùa và Nhi đúng 25 giây, năm cảnh thật: sân bay, bay, đáp, chào, ngắm Trái Đất',()=>{
 const plan=select('Hai bạn tên Rùa và Nhi cùng bay lên cung trăng, cùng thấy chị Hằng chú thỏ, 25 giây',[moon]).plan;
 assert.deepEqual(plan.names,['Rùa','Nhi']);
 assert.equal(plan.duration,25);
 assert.deepEqual(plan.scenePack.pack.stories[0].shots.map(s=>s.act),['moon-pad','moon-flight','moon-landing','moon-greeting','moon-earth']);
 assert.deepEqual(plan,cleanPlan(JSON.parse(JSON.stringify(plan))));
 assert.deepEqual(defaults,cleanPlan(defaults));
});
test('Mẫu thay thế dùng lại assets nhưng có cảnh thỏ dẫn qua đồi',()=>{
 const {plan}=select('Chú thỏ dẫn Rùa đi ngắm Trái Đất',[moon]);
 assert.equal(plan.scenePack.storyId,'tho-dan-duong');
 assert.equal(plan.scenePack.pack.stories[1].shots[2].act,'moon-rabbit');
});
test('Không fallback cho chủ đề lạ hoặc dùng lời thoại để đoán ngược bối cảnh',()=>{
 assert.equal(select('Du hành dưới đáy đại dương.\nThoại 1: Cung Trăng đẹp quá.',[moon]),null);
 assert.equal(select('Rùa và Nhi bay lên Cung Trăng',[]),null);
 assert.equal(select('Clip đi chơi rừng núi',[moon]).plan.theme,'forest');
 assert.equal(select('Trực on-call đêm nay',[moon]).plan.theme,'oncall');
 assert.equal(select('Đi qua rừng rồi tới bãi biển',[moon]),null);
});
test('Gói nhập JSON bị giới hạn về kích thước schema và loại hình; không chạy dữ liệu lạ',()=>{
 const badAct=structuredClone(input);
 badAct.stories[0].shots[0].act='https://example.org/stage.js';
 assert.throws(()=>validate(badAct),/không hợp lệ/);
 assert.throws(()=>validate({...input,accent:'red; url(https://example.org/)'}),/không hợp lệ/);
 assert.throws(()=>cleanPlan({...defaults,scenePack:{pack:input,storyId:'not-there'}}),/không hợp lệ/);
 const badId=structuredClone(input);
 badId.stories[0].shots[1].id=badId.stories[0].shots[0].id;
 assert.throws(()=>validate(badId),/không hợp lệ/);
 const clone=validate({...input,id:'vuon-sao',title:'Vườn Sao',keywords:['vườn sao'],stories:[input.stories[0]]});
 assert.equal(select('Dựng clip vườn sao',[moon,clone]).label,'Vườn Sao');
});

test('Anime mực matches explicit style prompts and survives local project JSON',()=>{
 const {plan}=select('Hai bạn bay lên cung trăng. 25 giây.\nPhong cách: Anime mực',[moon]);
 assert.equal(plan.visualStyle,'anime-ink');
 assert.equal(cleanPlan(JSON.parse(JSON.stringify(plan))).visualStyle,'anime-ink');
 assert.equal(cleanPlan({...plan,visualStyle:'https://example.org/script.js'}).visualStyle,undefined);
 assert.equal(select('Clip đi chơi trong rừng.\nPhong cách: anime mực',[moon]).styleUnavailable,true);
});

test('Cầu cuối có bộ nhân vật riêng, mở bằng cú suýt ngã rồi tua lại',()=>{
 const gym=validate(require('../public/clip-studio/packs/khit-khi.json'));
 const {plan}=select('Khít và Khỉ chơi cầu lông. 25 giây.',[moon,gym]);
 assert.equal(plan.visualStyle,'photo-album');
 assert.deepEqual(plan.names,['Khít','Khỉ']);
 assert.equal(plan.scenePack.pack.stories[0].shots[0].act,'gym-hook');
 assert.equal(plan.scenePack.pack.stories[0].shots[1].label,'5 giây trước');
 assert.deepEqual(cleanPlan(JSON.parse(JSON.stringify(plan))),plan);
});

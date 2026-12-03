'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {defaults,clean,rule}=require('../public/clip-studio/plan');

test('server topic uses on-call stages with editable Vietnamese captions',()=>{
 const plan=rule('Tiêu đề: Nửa đêm, server báo sập\nHai bạn tên Nam và Bình, 20 giây.\nThoại 4: Khởi động lại nhé.\nCâu kết: Đã hết đỏ.');
 assert.equal(plan.theme,'oncall');
 assert.equal(plan.duration,20);
 assert.deepEqual(plan.names,['Nam','Bình']);
 assert.equal(plan.stops[1],'Điện thoại báo động');
 assert.equal(plan.lines[3],'Khởi động lại nhé.');
 assert.equal(plan.ending,'Đã hết đỏ.');
 assert.deepEqual(JSON.parse(JSON.stringify(plan)),clean(plan));
});

test('legacy MVP plans remain compatible; unknown modes and unbounded inputs normalize safely',()=>{
 assert.deepEqual(clean(defaults),defaults);
 for(const [prompt,theme] of [['Đi phượt săn mây trên đèo','mountain'],['Đạp xe ven biển','coast'],['Cắm trại trong rừng','forest'],['Đi bộ qua phố đêm','city']]){
  assert.equal(rule(prompt).theme,theme);
 }
 assert.equal(clean({...defaults,theme:'unknown',duration:800,lines:['字'.repeat(200)]}).theme,'mountain');
 assert.equal(clean({duration:800}).duration,40);
 assert.equal(clean({lines:['字'.repeat(200)]}).lines[0].length,96);
 assert.throws(()=>clean([]));
});

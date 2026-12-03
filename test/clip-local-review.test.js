'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {validate,binary,spans,voiceCue}=require('../public/clip-studio/local-review.js');
const image={type:'image/png',bytes:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XbkUAAAAASUVORK5CYII='};
const doc={kind:'xuong-local-project',version:1,title:'Một giờ sáng',fps:24,
 shots:[{frames:120,label:'$200.000',line:'Đếm hộ tao.',motion:'in',image}]};
test('validate local project and never coerce node/markup into media',()=>{
 assert.deepEqual(validate(doc),doc);
 assert.throws(()=>validate({...doc,fps:100}));
 assert.throws(()=>validate({...doc,shots:[{...doc.shots[0],image:{type:'image/svg+xml',bytes:'AAA='}}]}));
 assert.throws(()=>binary({...image,bytes:'VVVVVVVVVVVVVVVV'}));
 assert.ok(binary(image) instanceof ArrayBuffer);
});
test('timing comes from frames, and voice stays inside its scene',()=>{
 const timing=spans([{frames:72},{frames:60},{frames:48}]);
 assert.deepEqual(timing,[{start:0,end:3},{start:3,end:5.5},{start:5.5,end:7.5}]);
 const q=voiceCue(2.45,timing[1]);assert.ok(q.rate>1&&q.end<=5.4);
 assert.equal(voiceCue(10,timing[1]),null);
});

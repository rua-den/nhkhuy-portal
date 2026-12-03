'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {cue,speechWindow,numbered}=require('../public/clip-studio/dialogue');
const p={duration:26,scenePack:{},theme:'mountain'};
test('speech windows track scene and speaker, with guarded speed fitting',()=>{
 assert.deepEqual(cue(p,1),{speaker:1,start:8,end:10.85,seconds:10.85-8});
 assert.equal(cue(p,4).speaker,1);
 assert.deepEqual(cue({...p,visualStyle:'photo-album'},0),{speaker:1,start:.22,end:4,seconds:4-.22});
 assert.equal(cue({duration:26,theme:'oncall'},4).end,20.4);
 assert.equal(speechWindow(p,1,2).rate,1);
 assert.ok(speechWindow(p,1,3.3).rate>1);
 assert.equal(speechWindow(p,1,8),null);
});
test('numbered voice files select cues, not the chooser’s arbitrary file order',()=>{
 const f=['05.m4a','01.wav','line-2.ogg'].map(name=>({name}));
 const result=numbered(f);
 assert.deepEqual([...result.keys()],[4,0,1]);
 assert.throws(()=>numbered([{name:'01.wav'},{name:'1.mp3'}]));
 assert.throws(()=>numbered([{name:'a.js'}]));
});

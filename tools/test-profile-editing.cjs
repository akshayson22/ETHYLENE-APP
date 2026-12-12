/* Deterministic pure-state tests; no browser, network or retained test data. */
"use strict";
const assert=require('node:assert/strict');
const editor=require('../static/js/profile-editing.js');
const {prepare}=require('../static/js/temperature-interpolation.js');
const base=[{day:0,temperature:8},{day:1,temperature:15},{day:3,temperature:8},{day:5,temperature:8}];
let passed=0;
function test(name,check){check();passed++;console.log(`PASS ${name}`);}

test('arbitrary-time insertion, sorted and selected',()=>{
  const result=editor.add(base,1.234567,19.25,5);
  assert.equal(result.selected,2);assert.deepEqual(result.points[2],{day:1.234567,temperature:19.25});
});
test('adding at an existing time selects without overwriting',()=>{
  const result=editor.add(base,1,29,5);
  assert.equal(result.selected,1);assert.deepEqual(result.points,base);
});
test('near duplicates select instead of adding',()=>{
  const result=editor.add(base,1+1e-11,29,5);
  assert.equal(result.points.length,4);assert.equal(result.selected,1);assert.equal(result.points[1].temperature,15);
});
test('interior changes can cross neighbours in either direction',()=>{
  const forward=editor.move(base,1,4,23,5);
  assert.equal(forward.selected,2);assert.deepEqual(forward.points.map(p=>p.day),[0,3,4,5]);
  const backward=editor.move(forward.points,2,.25,4,5);
  assert.equal(backward.selected,1);assert.deepEqual(backward.points.map(p=>p.day),[0,.25,3,5]);
});
test('moving onto an existing time is rejected',()=>{
  for(const day of [0,3,5,3+1e-11])assert.throws(()=>editor.move(base,1,day,20,5),/already exists/);
});
test('endpoint temperatures editable, times anchored',()=>{
  const first=editor.move(base,0,2,12,5);assert.deepEqual(first.points[0],{day:0,temperature:12});
  const last=editor.move(base,3,2,18,5);assert.deepEqual(last.points[3],{day:5,temperature:18});
});
test('interior removal keeps endpoints and a valid selection',()=>{
  const result=editor.remove(base,2,5);
  assert.deepEqual(result.points,[base[0],base[1],base[3]]);assert.equal(result.selected,2);
  const minimal=editor.remove(result.points,1,5);assert.equal(minimal.points.length,2);
});
test('endpoints cannot be removed',()=>{
  assert.throws(()=>editor.remove(base,0,5),/cannot be removed/);
  assert.throws(()=>editor.remove(base,3,5),/cannot be removed/);
});
test('151-change cap prevents new changes, not existing selection',()=>{
  const full=Array.from({length:151},(_,i)=>({day:i/10,temperature:8}));
  assert.throws(()=>editor.add(full,.05,12,15),/151/);
  assert.equal(editor.add(full,.1,20,15).selected,1);
});
test('short durations retain arbitrary sub-day changes',()=>{
  const end=1/86400,points=[{day:0,temperature:8},{day:end,temperature:8}];
  const result=editor.add(points,end/2,20,end);
  assert.equal(result.points[1].day,end/2);assert.equal(result.points.length,3);
});
test('shrinking samples the existing smooth curve at the new endpoint',()=>{
  const end=2.25,result=editor.resize(base,end),temperature=prepare(base,'smooth').at(end);
  assert.deepEqual(result.points.slice(0,-1),base.slice(0,2));
  assert.equal(result.points.at(-1).day,end);assert.equal(result.points.at(-1).temperature,temperature);
});
test('shrinking to a change retains its temperature',()=>{
  assert.deepEqual(editor.resize(base,1).points,[base[0],base[1]]);
});
test('extension retains all accepted changes and holds final temperature',()=>{
  const result=editor.resize(base,7);
  assert.deepEqual(result.points.slice(0,-1),base);assert.deepEqual(result.points.at(-1),{day:7,temperature:8});
});
test('full-profile extension rejects rather than losing accepted changes',()=>{
  const full=Array.from({length:151},(_,i)=>({day:i/20,temperature:8}));
  assert.throws(()=>editor.resize(full,10),/no accepted changes were dropped/);
  assert.equal(full.length,151);assert.equal(full.at(-1).day,7.5);
});
test('same-duration resize returns an independent clone',()=>{
  const result=editor.resize(base,5);assert.deepEqual(result.points,base);assert.notEqual(result.points,base);
  result.points[0].temperature=30;assert.equal(base[0].temperature,8);
});
test('all edits leave input arrays and point objects unchanged',()=>{
  const original=JSON.stringify(base);
  for(const result of [editor.add(base,.5,20,5),editor.move(base,1,2,20,5),editor.remove(base,1,5),editor.resize(base,6)]) {
    for(const point of result.points)assert.ok(!base.includes(point));
  }
  assert.equal(JSON.stringify(base),original);
});
test('invalid coordinates, indices and durations rejected',()=>{
  for(const bad of [NaN,Infinity,-1,6,'2',null]) {
    assert.throws(()=>editor.add(base,bad,8,5));assert.throws(()=>editor.move(base,1,bad,8,5));
  }
  for(const bad of [NaN,Infinity,-1,31,'8',null]) {
    assert.throws(()=>editor.add(base,.5,bad,5));assert.throws(()=>editor.move(base,1,2,bad,5));
  }
  for(const bad of [NaN,Infinity,0,1e-15,-1,16,'5',null])assert.throws(()=>editor.resize(base,bad));
  for(const bad of [-1,4,.5,NaN,'1']) {
    assert.throws(()=>editor.move(base,bad,2,8,5));assert.throws(()=>editor.remove(base,bad,5));
  }
});
test('invalid source profiles rejected',()=>{
  for(const points of [[],[base[0]],null,[base[0],base[2],base[1],base[3]],[base[0],base[0],base[3]],[{day:.1,temperature:8},base[3]],[base[0],{day:5,temperature:31}]]) {
    assert.throws(()=>editor.add(points,.5,8,5));
  }
});
test('near-end time normalization does not mutate accepted objects',()=>{
  const points=[{day:0,temperature:8},{day:5-1e-11,temperature:9}];
  const result=editor.validate(points,5);assert.equal(result.at(-1).day,5);assert.equal(points.at(-1).day,5-1e-11);
});
console.log(`${passed} pure profile-editing tests passed.`);

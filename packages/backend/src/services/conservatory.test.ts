import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visit} from './conservatory.js';
const notes = [{text:'[Garden Rose] Hi',id:'5',timestamp:'2026-01-01',sender:null},{text:'secret',id:'6',sender:'x',timestamp:''}];
test('signed actions advance the shelf and keep private values out of view',()=>{
  let raw=JSON.stringify({wishes:['secret'],other:42});
  for(const action of ['feed','feed','feed','catch','pip','mist','shake','press']){
    const v=visit(raw,notes,{action,item:action==='press'?'5':'2'},'Ash',5);
    assert.ok(v.value);raw=v.value;
  }
  const b=JSON.parse(raw);
  assert.deepEqual(b.wishes,['secret']);assert.equal(b.other,42);
  assert.equal(b.finds,1);assert.equal(b.water[1],1);assert.equal(b.heists,1);
  assert.equal(b.bugs,1);assert.equal(b.visits.length,8);assert.deepEqual(b.pressed,['5']);
  const output=JSON.stringify(visit(raw,notes,{action:'view'},null,0));
  assert.doesNotMatch(output,/secret/);assert.match(output,/Rose/);
});
test('closed jars, anonymous edits, unrecognized actions and invalid data cannot write',()=>{
  for(const cmd of [{action:'shake',item:'3'},{action:'mist',item:'2'},{action:'press',item:'6'},{action:'set'},{action:'bench'}])
    assert.throws(()=>visit(null,[],cmd,'Ash',5));
  assert.throws(()=>visit(null,[],{action:'feed'},null,5));
  assert.throws(()=>visit('{"bugs":6}',[],{action:'catch'},'Ash',5));
  assert.throws(()=>visit('{',[],{action:'feed'},'Ash',5));
});
test('plant and bench use the same signed notes as the phone',()=>{
  for(const [action,expected] of [['plant','[Garden Wisteria] hey'],['bench','[Bench] hey']]){
    const {note}=visit(null,[],{action,item:'wisteria',text:'hey'},'Ash',5);
    assert.equal(note?.sender,'Ash');assert.equal(note?.text,expected);
  }
});

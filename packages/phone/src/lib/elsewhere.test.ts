import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readTurn, act, start} from './elsewhere';
test('only companion moves, no replay, no forged hug',()=>{
 const line={sequence:3,role:'companion',content:'Hello\n[room: hug]'};
 assert.equal(readTurn({...line,role:'user'}),null);
 assert.equal(readTurn({...line,deleted_at:'x'}),null);
 assert.equal(readTurn({...line,content:'[room: delete]'}).move,undefined);
 const a=act(start,readTurn(line));
 assert.equal(a.offer,'ash');
 assert.equal(a.together,false);
 assert.equal(act(a,readTurn(line)),a);
 assert.equal(act({...start,offer:'you'},readTurn(line)).together,true);
 assert.equal(act(start,readTurn({...line,content:'[room: fire]'})).ash,'fire');
});

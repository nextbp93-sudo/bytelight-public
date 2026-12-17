import test from 'node:test';
import assert from 'node:assert/strict';
import {applyStampsUpdate, parseStamps, saveStamps, readStamps, restoreStamps} from './sticker-placements';

test('placement decoder bounds size and rejects invalid coordinates and broken values', () => {
  const stamp = {id:'s',x:0,y:1};
  assert.deepEqual(parseStamps('{'), []);
  assert.deepEqual(parseStamps(JSON.stringify([null, {}, {...stamp,y:-1}, {...stamp,x:2},stamp])),[stamp]);
  assert.equal(parseStamps(Array(25).fill(stamp)).length,6);
});

test('live stamp updates replace the target immediately', () => {
  applyStampsUpdate('message.live', [{id: 'pip', x: 0.2, y: 0.8}]);
  assert.deepEqual(readStamps('message.live'), [{id: 'pip', x: 0.2, y: 0.8}]);
});
test('only IDs and positions are persisted and failed saves preserve the last good state',async () => {
  const original = globalThis.fetch;
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const target='message.example';
  const placed=[{id:'s',x:.4,y:1}];
  const config:Record<string,string>={};
  let offline=false;
  try {
    Object.defineProperty(globalThis,'document',{value:{cookie:''},configurable:true});
    globalThis.fetch = async (url,options) => {
      assert.equal(url,'/api/settings');
      if(options?.method==='PUT'){
        if(offline) return new Response(null,{status:503});
        const {key,value} = JSON.parse(String(options.body));
        config[key]=value;
      }
      return Response.json({config});
    };
    await restoreStamps();
    await saveStamps(target,[],placed);
    assert.deepEqual(config,{'phone.stamps.v1.message.example':JSON.stringify(placed)});
    await restoreStamps();
    assert.deepEqual(readStamps(target),placed);
    assert.deepEqual(readStamps('letter.example'),[]);
    await assert.rejects(saveStamps(target,[],placed));
    offline=true;
    await assert.rejects(saveStamps(target,placed,[]));
    assert.deepEqual(readStamps(target),placed);
    offline=false;
    await saveStamps(target,placed,[]);
    assert.deepEqual(readStamps(target),[]);
  } finally {
    globalThis.fetch=original;
    if(originalDocument) Object.defineProperty(globalThis,'document',originalDocument);
    else Reflect.deleteProperty(globalThis,'document');
  }
});

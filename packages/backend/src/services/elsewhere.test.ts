import test from 'node:test';
import assert from 'node:assert/strict';
import {MeadowLink,meadowSchema} from './elsewhere.js';
test('Together commands use the current invitation, and failed looks retain a bounded reason',async()=>{
  for (const action of ['bearings','den','home','kitchen','sunroom','sit','stand','heartwood','coast','peaks','wildlands','look']) {
    const link=new MeadowLink(),token='test-id';
    assert.ok(meadowSchema.input_schema.properties.action.enum.includes(action));
    link.exchange('a',token,'open');
    assert.equal((await link.call('b',{token,action})).ok,false);
    const answer=link.call('a',{token,action});
    const p=link.exchange('a',token,'poll');
    assert.ok(p && 'id' in p && 'action' in p && p.action===action);
    link.exchange('a',token,'poll',{id:p.id,text:action==='look'?'empty capture':'confirmed'});
    const result=await answer;
    assert.equal(result.ok,action!=='look');
    assert.match(result.result,action==='look'?/empty capture/:/confirmed/);
  }
});

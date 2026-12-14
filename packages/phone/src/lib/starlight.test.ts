import test from 'node:test';
import assert from 'node:assert/strict';
import { moon, starlightMail } from './starlight';

test('eclipse moons and the two sides of a lunation', () => {
  assert.equal(moon(new Date('2024-04-08T18:20Z')).name, 'New moon');
  assert.equal(moon(new Date('2025-03-14T06:59Z')).name, 'Full moon');
  assert.equal(moon(new Date('2024-04-12')).name, 'Waxing crescent');
  assert.equal(moon(new Date('2024-04-04')).name, 'Waning crescent');
});
test('only addressed, available starlight letters reach Pip', () => {
  const l = {id:'x', title:'✦ Starlight · Home', author:'companion-a', recipients:['user'], state:'openable'};
  assert.deepEqual(starlightMail([l,{...l,title:null},{...l,state:'sealed'},{...l,recipients:['other']},{...l,author:'user'}]),[l]);
});

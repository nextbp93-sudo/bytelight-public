import test from 'node:test';
import assert from 'node:assert/strict';
import { outfit, pages, parseTune } from './treehouse';

test('keeps old crown, layers bow, buys once and refuses overdrafts',()=>{
  const old={count:1,accessory:'crown',recent:[20]};
  const both=outfit(old,'bow');
  assert.equal(both.accessory,'crown bow');
  assert.deepEqual(outfit(both,'wizard'),both);
  const bought=outfit(both,'specs');
  assert.equal(bought.spent,1);
  assert.equal(outfit(outfit(bought,'specs'),'specs').spent,1);
  assert.equal(bought.count,1);
  assert.deepEqual(bought.recent,[20]);
});
test('turn headings into leaves without the preface',()=>{
  assert.deepEqual(pages('# Title\n## 01 · First\nA\n## 02 · Second\nB'),[{title:'First',body:'A'},{title:'Second',body:'B'}]);
});
test('only play valid 16 beat strips',()=>{
  assert.equal(parseTune('[music:CDEFGABCc---c---]')?.score,'CDEFGABCc---c---');
  assert.equal(parseTune('[music:xxxxxxxxxxxxxxxx]'),null);
});

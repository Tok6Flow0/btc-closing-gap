import test from 'node:test';
import assert from 'node:assert/strict';
import {rankQuotes} from '../lib/routing.mjs';
const m={isInverse:false,priceIncrement:.1,quantityIncrement:1,minimumQuantity:1,contractMultiplier:.001};
const book={id:'A',bid:49000,ask:49000.1,ts:995,m};
test('fall through to a feasible venue when the tightest one cannot fit one lot',()=>{
  const large={...book,ask:49000,m:{...m,contractMultiplier:1}};
  const [choice]=rankQuotes([large,{...book,id:'B'}],1,100,1000);
  assert.equal(choice.id,'B');
  assert.equal(choice.quantity,2);
});
test('reject bad instruments, clocks and quotes before ranking',()=>{
  for(const diff of [{bid:49001},{ts:1001},{ts:970},{ask:49020},{m:null},{m:{...m,isInverse:true}}])
    assert.equal(rankQuotes([{...book,...diff}],1,500,1000).length,0);
  assert.equal(rankQuotes([{...book,id:'B',ts:996},book],-1,500,1000)[0].id,'B');
});
test('all rungs respect native increments, limit bounds, and protective stop',()=>{
  for (const side of [-1,1]) for (const budget of [100,200,400,500,800,4000]) {
    const x=rankQuotes([book],side,budget,1000)[0];
    assert.ok(x.notional<=budget);
    assert.ok((x.limitPrice-x.stopLossPrice)*side>0);
    assert.ok(Math.abs(x.stopLossPrice/x.limitPrice-1)<=.005+1e-10);
    const extra=side*(x.takeProfitPrice-x.limitPrice)-.0025*x.limitPrice;
    assert.ok(extra>=-1e-8 && extra<m.priceIncrement+1e-8);
    const ticks=x.takeProfitPrice/m.priceIncrement;
    assert.ok(Math.abs(ticks-Math.round(ticks))<1e-8);
    assert.ok(Number.isInteger(x.quantity));
    assert.ok(Math.abs(x.limitPrice/book.bid-1)<.0003);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {decision} from '../lib/decision.mjs';

const inputs = (phase=300) => {
  const slot=9000+phase, now=slot+5;
  const bars=(n,v)=>Array.from({length:n},(_,i)=>[slot-60*(i+1),v]);
  return {slot,now,cutoff:9900,
    book:{simulated:true,venueOrders:false,orders:[],positions:[],model:{futuresTakerFeeBps:5}},
    risk:{base:100,rung:5,pause:0,dailyDD:'0',drawdown:'0',locks:[]},
    feed:{at:now,boundary:slot,end:9900,k:.8,p:.82,strike:49000,closes:bars(24,49000),
      volumes:bars(65,1),clocks:[now,now,now,now]},
    quotes:[{id:'test',ts:now,bid:49000,ask:49000.1,m:{isInverse:false,priceIncrement:.1,
      quantityIncrement:1,minimumQuantity:1,contractMultiplier:.001}}]};
};
test('a second decision uses new data, unchanged sizing and the original exit',()=>{
  const a=decision(inputs()), next=inputs(600);
  next.feed.volumes[0][1]=4;
  const b=decision(next);
  assert.equal(a.edge.side,1);
  assert.equal(b.edge.side,-1);
  assert.equal(b.exitAt,a.exitAt);
  assert.equal(b.budget,500);
  assert.equal(b.best.quantity,10);
  assert.ok(b.breakEven<b.best.bid);
  assert.equal(decision({...next,feed:inputs().feed}).skip,'sources');
});
test('mode, fee, and source failures do not produce a proposal',()=>{
  for (const field of [{simulated:false},{venueOrders:true},{model:{}}]) {
    const x=inputs();
    Object.assign(x.risk,{dailyDD:3,drawdown:3});
    Object.assign(x.book,field);
    assert.ok(decision(x).skip);
  }
  const x=inputs();
  Object.assign(x.risk,{dailyDD:3,drawdown:3});
  x.feed.clocks[1]-=31;
  assert.equal(decision(x).skip,'expired');
});
test('both exits and cost check follow the final side',()=>{
  for (const side of [1,-1]) {
    const x=inputs();
    x.feed.k=x.feed.p=side===1?.55:.45;
    x.history=Array.from({length:8},(_,i)=>({q:9000-900*(i+1),value:1}));
    const {best,edge,targetNetBps}=decision(x);
    assert.equal(edge.side,side);
    assert.ok((best.takeProfitPrice/best.limitPrice-1)*side>=.0025-1e-10);
    assert.ok((best.limitPrice-best.stopLossPrice)*side>0);
    assert.ok(targetNetBps>14.9);
    x.book.model.futuresTakerFeeBps=15;
    assert.equal(decision(x).skip,'target-cost');
  }
});

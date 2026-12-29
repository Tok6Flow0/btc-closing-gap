import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adapt} from '../lib/adapt.mjs';

const q=900000, edge={side:-1,direction:1,baseline:-1,reason:'fade'};
const rows=Array.from({length:8},(_,i)=>({q:q-900*(i+1),value:i+1}));
test('switch only with eight completed disagreements and a positive margin',()=>{
  const x=adapt(edge,q,rows);
  assert.deepEqual([x.side,x.n,x.mean,x.reason,x.original],[1,8,4.5,'recent-crowd',-1]);
  assert.equal(adapt(edge,q,rows.slice(1)).side,-1);
  assert.equal(adapt(edge,q,rows.map(r=>({...r,value:-r.value}))).side,-1);
  assert.equal(adapt(edge,q,rows.map(r=>({...r,value:0}))).side,-1);
  assert.equal(adapt(edge,q,rows.map(r=>({...r,value:r.value-4.25}))).side,-1);
  assert.equal(adapt({...edge,side:1},q,rows).reason,'fade');
});
test('the current and future quarters, expired marks and empty values cannot vote',()=>{
  const tail=rows.slice(1);
  for (const extra of [{q,value:5},{q:q+900,value:5},{q:q-87300,value:5},{q:q-900,value:null}])
    assert.equal(adapt(edge,q,[...tail,extra]).n,7);
  assert.equal(adapt(edge,q,[...tail,{q:q-86400,value:8}]).n,8);
  assert.throws(()=>adapt(edge,q,[...rows,rows[0]]),/Duplicate/);
});

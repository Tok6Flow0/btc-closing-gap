import test from 'node:test';
import assert from 'node:assert/strict';
import {target} from '../lib/eligibility.mjs';
const second={quarter:900,phase:600};
const risk={locks:[],base:100,rung:5,pause:1200,dailyDD:'0',drawdown:'0'};
test('permit a new read after a confirmed refusal, never after an accepted or unknown action',()=>{
  const refused={...risk,locks:[[1200,'refused']]};
  assert.equal(target(second,refused,[],[]),500);
  assert.equal(target({...second,phase:300},refused,[],[]),null);
  for(const status of ['unknown','accepted'])
    assert.equal(target(second,{...risk,locks:[[1200,status]]},[],[]),null);
  for(const status of ['cancelled','filled','open'])
    assert.equal(target(second,risk,[{kind:'limit',status,createdAtUtc:new Date(1200000).toISOString()}],[]),null);
  assert.equal(target(second,risk,[],[{status:'open'}]),null);
});
test('drawdown alerts leave the primary and second decisions eligible at the same rung',()=>{
  for (const phase of [300,600]) {
    const window={...second,phase};
    for (const change of [{dailyDD:1.95},{drawdown:'1.5'},{dailyDD:'3.25',drawdown:2.25}])
      assert.equal(target(window,{...risk,pause:0,...change},[],[]),500);
    assert.equal(target(window,{...risk,base:800,drawdown:12,dailyDD:15.6},[],[]),4000);
  }
});
test('external restrictions, unknown outcomes and incomplete data still block both decisions',()=>{
  const alert={...risk,dailyDD:3,drawdown:2};
  for (const phase of [300,600]) {
    const window={...second,phase};
    for (const change of [{pause:1201},{pause:null},{base:801},{rung:8},{drawdown:null},
      {dailyDD:''},{dailyDD:-1},{drawdown:Infinity},{locks:[[1200,'unknown']]}])
      assert.equal(target(window,{...alert,...change},[],[]),null);
    assert.equal(target(window,alert,[],[{status:'open'}]),null);
    assert.equal(target(window,alert,[{kind:'limit',status:'filled',createdAtUtc:new Date(1200000).toISOString()}],[]),null);
  }
});

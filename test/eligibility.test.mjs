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
test('second look cannot bypass a risk stop or size from missing values',()=>{
  for(const change of [{pause:1201},{base:801},{rung:8},{dailyDD:1.95},{drawdown:1.5},{drawdown:null}])
    assert.equal(target(second,{...risk,...change},[],[]),null);
  assert.equal(target(second,{...risk,base:800},[],[]),4000);
});

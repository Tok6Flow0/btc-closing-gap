import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const hash = s => createHash('sha256').update(s).digest('hex');
const manifest = JSON.parse(read('flusso.json'));
const flow = JSON.parse(read('flow.json'));

test('the Paper manifest, procedure, and published trade history match their recorded digests',()=>{
  // Consistency check only. Flusso Community verifies the publisher signature.
  assert.equal(manifest.kind,'paper-tested');
  assert.equal(manifest.prompt,'STRATEGY.md');
  assert.equal(manifest.flow,'flow.json');
  const evidence = manifest.evidence.find(x=>x.mode==='paper');
  assert.equal(evidence.attestation,'evidence/attestation.json');
  assert.equal(evidence.trades,'evidence/trades.csv');
  const report=JSON.parse(read(evidence.attestation));
  assert.equal(report.mode,'paper');
  assert.equal(manifest.version,report.strategy.version+'.0.0');
  assert.equal(hash(read(manifest.prompt)),report.strategy.promptSha256);
  assert.equal(hash(read(evidence.trades)),report.trades.sha256);
  assert.equal(report.trades.rows,read(evidence.trades).trim().split('\n').length-1);
});

test('only the five perpetual venues are routed through the risk gate',()=>{
  const orders=flow.nodes.filter(x=>x.kind==='order');
  const venues=['bybit','gate','kraken','kucoin','okx'];
  assert.deepEqual(orders.map(x=>x.venue).sort(),venues);
  assert.deepEqual([...manifest.venues.trades].sort(),venues);
  for (const order of orders) {
    assert.equal(order.orderType,'limit');
    assert.deepEqual(flow.edges.filter(e=>e.to===order.id).map(e=>e.from),['risk.yes']);
    const exit=flow.nodes.find(x=>x.kind==='exit' &&
      flow.edges.some(e=>e.from===order.id && e.to===x.id));
    assert.equal(exit.stopLossPct,.5);
    assert.equal(exit.takeProfitPct,.25);
    assert.equal(exit.maxHoldingMinutes,10);
  }
});

test('the published Paper procedure and flow both describe drawdown alerts',()=>{
  const procedure=read(manifest.prompt);
  assert.match(procedure,/drawdowns are alerts only/i);
  assert.match(flow.nodes.find(node=>node.id==='risk').title,/drawdown alerts only/i);
  assert.match(procedure,/1[.]5% of B over four hours or 1[.]95% of B for the day/);
});

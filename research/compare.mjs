// Carry the ladder and cooldowns over chronologically disjoint collections.
import {pathToFileURL} from 'node:url';
import {prepare, simulate, summary} from './replay.mjs';
import {paired} from './uncertainty.mjs';

export function compare(periods, lag=60, frictionBps=0) {
  function run(rule) {
    const series=periods.flatMap(data=>simulate(data,{rule,lag,frictionBps}));
    if (!series.length) throw new Error('No covered windows for '+rule);
    return series;
  }
  const before=run('baseline'), after=run('revised');
  return {
    lag, frictionBps,
    baseline:summary(before),
    revised:summary(after),
    paired:paired(before,after)
  };
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const periods=process.argv.slice(2).map(dir=>prepare(dir));
  for (const [lag,cost] of [[60,0],[0,0],[120,0],[60,2]])
    console.log(JSON.stringify(compare(periods,lag,cost)));
}

import { prepare, simulate } from './replay.mjs';
import { pathToFileURL } from 'node:url';

// Match decisions before risk throttles. Resample four-hour groups to preserve
// local dependence within each group. The interval is exploratory.
export function paired(before, after) {
  const old = new Map(before.map(x => [x.q,x]));
  const groups = new Map();
  let changes=0, count=0, total=0;
  for (const next of after) {
    const prev = old.get(next.q);
    if (!prev) continue;
    const key = Math.floor(next.q / 14400);
    const group = groups.get(key) ?? {sum:0,n:0};
    group.sum += next.bps - prev.bps;
    group.n++;
    groups.set(key,group);
    changes += Number(prev.side !== next.side);
    total += next.bps - prev.bps;
    count++;
    old.delete(next.q);
  }
  const blocks = [...groups.values()];
  if (blocks.length<2) return null;
  let state=32017;
  const random = () => (state = (Math.imul(1664525,state) + 1013904223) >>> 0) / 2**32;
  const draws = Array.from({length:10000}, () => {
    let sum=0,n=0;
    for (let j=0;j<blocks.length;j++) {
      const block=blocks[Math.floor(random()*blocks.length)];
      sum+=block.sum;
      n+=block.n;
    }
    return sum/n;
  }).sort((a,b)=>a-b);
  return {count,changes,blocks:blocks.length,delta:total/count,interval:[draws[249],draws[9749]]};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const data=prepare(process.argv[2],process.argv[3]);
  console.log(paired(simulate(data,{rule:'baseline'}),simulate(data)));
}

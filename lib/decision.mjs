import {adapt} from './adapt.mjs';
import {entryWindow, freshness} from './cadence.mjs';
import {target} from './eligibility.mjs';
import {features} from './features.mjs';
import {rankQuotes} from './routing.mjs';
import {signal} from './signal.mjs';
import {economics} from './economics.mjs';

// Pure decision only. The host verifies ownership, the published version,
// contract and feed identities and book attribution before calling this.
export function decision({slot,now,cutoff,risk,book,feed,quotes,history=[]}) {
  const window=entryWindow(slot,now,cutoff);
  if (!window) return {skip:'window'};
  if (book?.simulated!==true || book.venueOrders!==false) return {skip:'mode'};
  const budget=target(window,risk,book.orders,book.positions);
  if (!budget) return {skip:'risk-or-history'};
  if (!feed || !Number.isFinite(feed.at) || feed.at<slot || feed.at>now ||
      feed.boundary!==Math.floor(feed.at/60)*60 ||
      !Array.isArray(feed.clocks) || feed.clocks.length!==4 ||
      !Array.isArray(feed.closes) || !Array.isArray(feed.volumes)) return {skip:'sources'};
  const stats=features(feed);
  if (!stats) return {skip:'bars'};
  const original=signal({...stats,k:feed.k,p:feed.p,strike:feed.strike,minutes:(window.end-feed.at)/60});
  if (!original) return {skip:'tie-or-input'};
  const edge=adapt(original,window.quarter,history);
  const ranked=rankQuotes(quotes,edge.side,budget,now);
  if (!ranked.length) return {skip:'quotes'};
  const best=ranked[0];
  const deadline=freshness(window,now,[...feed.clocks,best.ts],feed.end);
  if (!deadline) return {skip:'expired'};
  const rate=book.model?.futuresTakerFeeBps;
  if (!Number.isFinite(rate) || rate<0 || rate>=10000) return {skip:'fees'};
  const entry=edge.side>0 ? best.ask : best.bid;
  const atTarget=economics({side:edge.side,entry:best.limitPrice,exit:best.takeProfitPrice,entryBps:rate,exitBps:rate});
  if (!(atTarget.net>0)) return {skip:'target-cost'};
  const {breakEven}=economics({side:edge.side,entry,exit:entry,entryBps:rate,exitBps:rate});
  return {budget,deadline,targetNetBps:atTarget.net,breakEven,best,ranked,stats,edge,phase:window.phase,exitAt:window.end};
}

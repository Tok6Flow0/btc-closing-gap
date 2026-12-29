# BTC Closing Gap v11 · Paper research

This Paper trial tests whether bursts of BTC trading volume help identify when to disagree with short-term prediction markets. The v10 signal reduced modeled losses compared with v9 on the combined sample. **Neither version covered trading costs.** The tables below use the historical pauses. Results for the v11 schedule require a separate replay and forward sample.

## Drawdown alerts in v11

The trial checks every five minutes. The four-hour alert triggers when losses from the trailing peak reach 1.5% of the daily base. The daily alert triggers at 1.95% from the peak since midnight in Barbados (04:00 UTC). Both calculations use settled returns after fees and include zero as a possible peak. At a $100 base the thresholds are $1.50 and $1.95.

Each alert fires on a crossing and can fire again after drawdown falls below the threshold. Neither alert interrupts the schedule or resets the recovery ladder. More entries during drawdowns increase exposure to losses and fees. The $4,000 notional cap and 0.5% stop remain in place. The host must still enforce access restrictions, fresh quotes, one position at a time and one accepted order per quarter.

## Signal and execution

A binary contract can strongly favor Up even if the remaining move from the current perpetual price is negative. [Kalshi describes its reference window](https://help.kalshi.com/en/articles/13823838-crypto-markets). The model uses an approximation to that window, with a different spot source. The two books can also have different opening benchmarks. Treat the gap as a testable directional indicator.

At minute five, compute the two-book baseline in [consensus.mjs](lib/consensus.mjs). Compare the average Up price with a normal approximation derived from spot, the Kalshi strike, one-minute realized volatility and time remaining. Use the sign of this difference if its magnitude reaches five percentage points and relative volume reaches 1.5. Otherwise keep the baseline. See the [full procedure](STRATEGY.md) for definitions.

If a quarter remains unused, a second fresh decision at minute ten can recover missed opportunities. It requires an eligible primary slot, no accepted order and no unresolved outcome. Both entries have the same exit deadline. The [decision module](lib/decision.mjs) produces a candidate or a skip reason. The host owns the clock, atomic reservation, authoritative Paper book, verification and reconciliation.

## Historical replay with v10 drawdown pauses

The earlier sample informed the choice of rule. The later sample checks how well it carried forward. Each table row starts a new risk ledger at a fixed $100 base. Mean basis points use every covered candidate before applying risk limits. The trade count and net dollars use only orders allowed by the replayed ladder and pauses.

| OKX sample in UTC | Rule | Candidates | Mean net bp | Trades | Net USD equivalent |
| --- | --- | ---: | ---: | ---: | ---: |
| Dec 14–21, 2026 | v9 | 684 | −9.541 | 40 | −19.27 |
| Dec 14–21, 2026 | v10 | 686 | −8.152 | 51 | −12.92 |
| Dec 22–26, 2026 | v9 | 443 | −11.313 | 28 | −8.14 |
| Dec 22–26, 2026 | v10 | 445 | −11.174 | 29 | −7.85 |

On the 443 common later observations the direction changed 24 times. The mean paired improvement was 0.209 bp with a four-hour block bootstrap 95% interval from −0.930 to +1.330 bp. The interval includes deterioration. Simply following both books scored −7.627 bp on the later sample but −10.837 bp on the earlier one. This comparison tested several variants. Correlated exchange prices and repeated tuning limit inference.

When the ledger carries forward across both samples, prior outcomes affect the next rung and the next eligible quarter. This produces different totals from two independent starts.

| Exit delay | Extra round-trip cost | v9 trades | v10 trades | v9 net | v10 net |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 s | 0 bp | 56 | 63 | −30.40 | −25.45 |
| 60 s | 0 bp | 58 | 69 | −30.67 | −24.32 |
| 120 s | 0 bp | 52 | 55 | −23.97 | −22.33 |
| 60 s | 2 bp | 54 | 64 | −33.82 | −26.72 |

Only four additional candidates came from the second decision. In the 60-second combined case the volume rule alone also allowed 69 trades. The frequency gain came from how the different return path interacted with drawdown limits. Actual frequency can fall. For example, with a 120-second delay on the later sample alone, trades fell from 34 to 33.

## Assumptions and execution sensitivity

- Use completed one-minute observations. Earlier eligible quarters start Dec 14 at 15:00 UTC and end Dec 21 at 22:30 UTC. Later quarters run Dec 22 at 00:00 UTC through Dec 26 at 17:00 UTC. The gap between collections has no simulated fills.
- Kalshi provides minute bid and ask closes. Polymarket history uses a lagged price sample, so its historical executable spread is unavailable. The scheduled trial checks both current spreads. Replays use Coinbase closes and OKX BTC volume. They do not reconstruct simultaneous venue quotes or the Kraken spot health check.
- Use the next minute open for entry and the quarter boundary plus the specified delay for exit. A crossed stop uses the stop or the worse bar open. Charge 5 bp on each traded notional. Ignore funding, queue position, market impact, native lot rounding and intraminute ordering. Assume USDT at USD parity. Risk results use target notionals, fixed base, no scaling and the existing 1×, 2×, 4×, 5× ladder. Missing paths are excluded.
- A passive alternative rested 1 bp away until minute ten with a 2 bp maker fee. On the later sample, counting every qualifying intrabar extreme gave 400 modeled fills at −8.949 bp. Checking minute closes gave 303 at −14.241 bp. Neither reconstructs actual checks. This sensitivity to [adverse fills](https://arxiv.org/abs/2409.12721) is why the procedure retains marketable limits.

## Run the checks

Use Node 22 or later with the built-in test runner. The replay scripts use local market data. They send no orders. Supply separate observation directories in chronological order.

The replay, passive and compare scripts default to the v11 ledger. Each summary identifies the risk version and counts four-hour and daily alerts separately. The `--v10` option replays the historical pauses for either signal rule. The paired uncertainty calculation uses the same matched observations under both schedules.

```sh
node --test
node research/replay.mjs ./earlier okx
node research/replay.mjs ./later okx
node research/uncertainty.mjs ./later okx
node research/passive.mjs ./later okx
node research/compare.mjs ./earlier ./later
node research/replay.mjs --v10 ./earlier okx
node research/replay.mjs --v10 ./later okx
node research/compare.mjs --v10 ./earlier ./later
```

Each input directory takes the following JSON objects. Keys representing time are Unix seconds. Raw market archives are not bundled.

| File | Shape |
| --- | --- |
| contracts.json | Kalshi ticker → [quarter start, strike, unused result] |
| kalshi.json | quarter start → minute end → [Yes bid, Yes ask, volume] |
| poly.json | quarter start → minute end → Up price in (0,1) |
| coinbase.json | minute start → [open, high, low, close, volume] |
| okx.json | minute start → [open, high, low, close, BTC volume] |
| Optional comparison venue | Same minute format as OKX in a file named for the venue |

## Forward review

Compare all eligible windows, actual fills per day, rejected and missed entries, time beyond the exit deadline, fees, signed funding and net by settlement currency. Report primary and second decisions separately. Record threshold crossings and distinguish entries during elevated drawdown. Compare v11 with v10 on the same windows and include all extra fees. Keep alternative outcomes in research only. Never count a hypothetical fill in Paper performance.

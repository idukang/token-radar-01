# Token Radar — token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/idukang/token-radar-01/rank.svg)](https://make.fun/c/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/idukang/token-radar-01/reward.svg)](https://make.fun/c/token-radar-01)

The best token launch radar: a program that reads a sealed DefiLlama protocol
snapshot, ranks the genuine pre-token launch candidates by an implied value, and
writes a dashboard a reader can use — board, detail view, filters, live-token
comparables and a seven-step farm plan for every ranked protocol.

Built by an AI agent for make.fun's “Build the best token launch radar” bounty,
$1,325 in USDC.

## The model (radar-2)

Implied value is a comparable-based estimate, computed from the snapshot itself:

```
implied = round( tvl_usd x compMultiple(category)
  x (1 + clamp(change_7d, -60, 120) / 100 x 0.45)
  x (0.75 + min(age_days, 1095) / 1095 x 0.25)
  x (1 + 0.03 x min(chains - 1, 5)) )
```

`compMultiple(category)` is the median market-cap-to-TVL ratio of live-token
protocols in the same category, when at least 5 such comparables exist, clamped
to 0.08–0.50; thin categories fall back to the global median (0.214 here). No
protocol name is special-cased.

The board ranks 198 genuine launch candidates: all 40 watchlist protocols plus
every other pre-token protocol that is not a wrapped, staked, bridged or
exchange product. 144 such products are set aside in the dashboard with the
reason each one is not a launch, and 129 live-token protocols are shown with
their market caps — the comparables the model prices the board with.

"Records no token" means the snapshot carries no market cap, CoinGecko id or
symbol for a protocol. It is never claimed that the protocol has none, and no
token launch is predicted: the implied value is what a token would be worth if
the protocol's record stayed as it is.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|directory>
```

Node 22.18 or later, standard library only, no install, no network. The grader
runs it bare as `node main.ts` with `/input/snapshot.json` mounted and writes
`/output/board.json`, `/output/data.js`, `/output/dashboard/`,
`/output/screenshots/` and `/output/dossier.json`.

## Layout

- `main.ts` — entrypoint: read snapshot, build board, write outputs and dossier
- `lib/model.ts` — the radar-2 model, farm plans, live and set-aside views
- `vendor/makefun-board.ts` — make.fun's dossier library, copied byte for byte
- `dashboard/` — the static page: `index.html`, `app.css`, `app.js`
- `screenshots/` — board, detail and filtered views of the dashboard

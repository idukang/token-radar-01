// Token Radar, model radar-2: one snapshot of the protocol universe in, one ranked board out.
//
// The board ranks genuine launch candidates only: protocols whose DefiLlama record carries no
// token (no market cap, no CoinGecko id, no symbol) and that are not a wrapped, staked, bridged
// or exchange product of a token that already trades. Everything else is set aside in the
// dashboard with its reason, never mixed into the ranking. The watchlist (40 protocols) is the
// floor: every one of them is ranked, and the radar adds every other genuine candidate below
// (and above) that floor, so the board is the whole launch-candidate universe in this snapshot.
//
// Implied value is a comparable-based estimate, computed from the snapshot itself, never from a
// hand-kept list of names:
//
//   compMultiple(category) = median(mcap_usd / tvl_usd) over live-token protocols in the same
//                            category, when at least 5 such comparables exist, clamped to
//                            [0.08, 0.50]; otherwise the global median over all live-token
//                            protocols with a market cap (0.214 on this snapshot). A category
//                            with one or two live tokens cannot set its own multiple: a single
//                            outlier (one live protocol at 400x TVL) must not reprice a whole
//                            category, so thin categories fall back to the global median.
//   growth     = clamp(change_7d, -60, 120) per cent; growthMult = 1 + growth/100 * 0.45
//   maturity   = 0.75 + min(age_days, 1095) / 1095 * 0.25   (age unknown: 365 days)
//   chainMult  = 1 + 0.03 * min(chains - 1, 5)
//   implied    = max(1, round(tvl_usd * compMultiple * growthMult * maturity * chainMult))
//
// TVL is the size of the business a token would price; the comparable multiple is what the
// market already pays per dollar of TVL for tokens in the same line of business; growth says
// whether that business is expanding or shrinking this week; maturity says how long it has run
// with no token (older, still growing, is a more established business); breadth says how many
// chains it already serves. No protocol name is ever special-cased: the same function scores
// every row, and the dashboard recomputes every row from these figures.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_bonus: number;
  chain_cap: number;
  comp_min_n: number;
  comp_floor: number;
  comp_cap: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.45,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.75,
  maturity_range: 0.25,
  maturity_days: 1095,
  unknown_age_days: 365,
  chain_bonus: 0.03,
  chain_cap: 5,
  comp_min_n: 5,
  comp_floor: 0.08,
  comp_cap: 0.5,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** One live-token comparable: what the market pays per dollar of TVL in a category. */
export interface Comparable {
  slug: string;
  name: string;
  mcap_usd: number;
  tvl_usd: number;
  ratio: number;
}

/** One category's comparable multiple, as computed from the snapshot. */
export interface CompRow {
  category: string;
  n: number;
  median: number | null;
  multiple: number;
  from_category: boolean;
}

/** The comparable multiples for every category, plus the global median they fall back to. */
export interface Comps {
  global_median: number;
  rows: CompRow[];
  by_category: Record<string, CompRow>;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    comp_multiple: number;
    comp_n: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with its farm plan and comparables. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  watchlist: boolean;
  comp_multiple: number;
  comp_n: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  comparables: Comparable[];
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  ratio: number | null;
}

/** A pre-token protocol set aside from the ranking, with the reason it is not a launch. */
export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  reason: string;
}

/** Everything the dashboard needs: the board, the live set, the set-aside set, and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  live_no_mcap: number;
  set_aside_size: number;
  global_median: number;
  comps: CompRow[];
  rows: RadarRow[];
  live: LiveRow[];
  set_aside: SetAsideRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a sorted list, or null when it is empty. */
function medianOf(sorted: number[]): number | null {
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** Categories whose product is a wrapped, staked or bridged form of a token that already trades. */
const DERIVATIVE_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** Exchange names: a protocol beginning with one is that exchange's own product. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
/** Whole words in a name that mark a wrapped or staked product. */
const WRAPPED_WORDS = new Set(['wrapped', 'staked', 'staking']);

/**
 * Why a pre-token protocol is NOT a genuine launch candidate, or null when it is one.
 * This is the watchlist's own rule, applied to every protocol, not just the watchlist: a
 * wrapped/staked/bridged product of a token that already trades is not a token that does not
 * exist yet, and a centralised exchange is not a protocol waiting on a launch of its own.
 */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (p.category !== null && DERIVATIVE_CATEGORIES.has(p.category)) {
    return `${p.category}: a ${p.category.toLowerCase()} product of a token that already trades, not a protocol waiting on a launch of its own`;
  }
  if (VERSIONED.test(p.name)) return 'Versioned pool: the name ends in a version marker, so this is a pool of another protocol';
  const words = p.name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 0);
  if (words.some((w) => WRAPPED_WORDS.has(w))) return 'Wrapped or staked product: its name carries wrapped, staked or staking, so its token already trades through another protocol';
  for (const prefix of EXCHANGE_PREFIXES) {
    if (p.name.startsWith(prefix)) return `Exchange product: the name begins with ${prefix}, so this is that exchange's own product`;
  }
  return null;
}

/** Whether a protocol is one the board may rank: pre-token and not a derivative product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && exclusionReason(p) === null;
}

/** The comparable multiples, computed from the snapshot's live-token protocols. */
export function computeComps(snapshot: Snapshot, model: ModelConstants = MODEL): Comps {
  const byCategory = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of snapshot.protocols) {
    if (isPreToken(p)) continue;
    if (p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0) continue;
    const ratio = p.mcap_usd / p.tvl_usd;
    all.push(ratio);
    const cat = p.category ?? 'Other';
    const list = byCategory.get(cat) ?? [];
    list.push(ratio);
    byCategory.set(cat, list);
  }
  all.sort((a, b) => a - b);
  const globalMedian = medianOf(all) ?? 0.25;
  const categories = [...new Set(snapshot.protocols.map((p) => p.category ?? 'Other'))].sort();
  const rows: CompRow[] = categories.map((category) => {
    const ratios = (byCategory.get(category) ?? []).sort((a, b) => a - b);
    const med = medianOf(ratios);
    if (med !== null && ratios.length >= model.comp_min_n) {
      return { category, n: ratios.length, median: round4(med), multiple: round4(Math.min(model.comp_cap, Math.max(model.comp_floor, med))), from_category: true };
    }
    return { category, n: ratios.length, median: med === null ? null : round4(med), multiple: round4(globalMedian), from_category: false };
  });
  const by_category: Record<string, CompRow> = {};
  for (const r of rows) by_category[r.category] = r;
  return { global_median: round4(globalMedian), rows, by_category };
}

/** The three best comparables in a category: live tokens, by market cap, with their ratios. */
export function comparablesFor(snapshot: Snapshot, category: string | null): Comparable[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && (p.category ?? 'Other') === (category ?? 'Other'))
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0))
    .slice(0, 3)
    .map((p) => ({ slug: p.slug, name: p.name, mcap_usd: p.mcap_usd!, tvl_usd: p.tvl_usd, ratio: round4(p.mcap_usd! / p.tvl_usd) }));
}

/** The multipliers and the implied value one protocol gets under `model` and `comps`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  comps: Comps,
  model: ModelConstants,
): { implied: number; compMultiple: number; compN: number; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const comp = comps.by_category[protocol.category ?? 'Other'];
  const compMultiple = comp === undefined ? comps.global_median : comp.multiple;
  const compN = comp === undefined ? 0 : comp.n;
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = 1 + model.chain_bonus * Math.min(Math.max(protocol.chains.length - 1, 0), model.chain_cap);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * compMultiple * growthMult * maturityMult * chainMult));
  return { implied, compMultiple, compN, growthPct, growthMult, maturityMult, chainMult, age };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const comps = computeComps(snapshot, model);
  const watchlist = new Set(snapshot.watchlist);
  const chosen = snapshot.protocols.filter((p) => isRankable(p));
  const scored = chosen.map((p) => {
    const v = impliedValue(p, snapshot.as_of, comps, model);
    return { p, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    watchlist: watchlist.has(s.p.slug),
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    model: {
      comp_multiple: round4(s.v.compMultiple),
      comp_n: s.v.compN,
      growth_pct: round4(s.v.growthPct),
      growth_multiplier: round4(s.v.growthMult),
      maturity_multiplier: round4(s.v.maturityMult),
      chain_multiplier: round4(s.v.chainMult),
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 200;
  if (p.tvl_usd >= 100_000_000) return 120;
  if (p.tvl_usd >= 10_000_000) return 75;
  return 50;
}

/** Gas for one transaction on the protocol's main chain: Ethereum is dear, most others are not. */
function gasFor(p: SnapshotProtocol): string {
  const chain = chainOf(p);
  if (chain === 'Ethereum') return 'about $9 of gas';
  if (chain === 'Bitcoin' || chain === 'Solana') return 'under $1 of gas';
  return 'about $2 of gas';
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's core action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open, so the protocol records you as a supplier.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open through at least one fee cycle.`;
  if (c.includes('yield') || c.includes('farm')) return `Deposit $${capital} of USDC into ${name}'s main yield position on ${chain} and leave it earning.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and keep the receipt token in the same wallet.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} on ${chain} and open one small hedged position, not a leveraged bet.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and place one small position on a market that settles within the week.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares in the farming wallet.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it in the farming wallet.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield-bearing asset on ${chain} through ${name} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active for the full hold.`;
  if (c.includes('chain')) return `Bridge $${capital} of USDC to ${name}'s chain and use it once inside an app built on that chain.`;
  if (c.includes('basis')) return `Deposit $${capital} into ${name}'s basis position on ${chain} and keep it open through one funding cycle.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A second, different qualifying action for the same protocol, so the farm is not one click. */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  const small = Math.max(20, Math.round(capital / 4));
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow $${small} against the supply on ${name}, then repay it in full within the same week so the loan is recorded and closed cleanly.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Swap $${small} through ${name}'s main pool on ${chain} once a week, in the same wallet, so trading activity is recorded beside the liquidity.`;
  if (c.includes('yield') || c.includes('farm')) return `Claim the yield ${name} pays on ${chain} once, then redeposit it, so the claim and the redeposit are both on record.`;
  if (c.includes('staking') || c.includes('restak')) return `Delegate a second $${small} tranche through ${name} on ${chain} a week after the first, so the stake is built in two dated steps.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Close the first hedged position on ${name} after a week and open one fresh small hedge, so the account shows repeated use.`;
  if (c.includes('prediction')) return `Place a second $${small} position on a different ${name} market, so the account is not a single bet.`;
  if (c.includes('curator') || c.includes('allocator')) return `Vote on one ${name} vault proposal, or deposit $${small} into a second vault on ${chain}, so governance or a second vault is on record.`;
  if (c.includes('stable')) return `Swap $${small} of the stable asset through ${name} on ${chain} once, so the account shows both minting and use.`;
  if (c.includes('rwa')) return `Claim the yield ${name} pays on its asset once a month and keep the receipt, so the holding is visibly active.`;
  if (c.includes('insurance')) return `File one test claim enquiry with ${name} on ${chain} and keep the reference, so the policy is visibly in use.`;
  if (c.includes('chain')) return `Send one small transaction inside an app on ${name}'s chain each week, so the chain sees repeated activity from the wallet.`;
  if (c.includes('basis')) return `Top the ${name} basis position up by $${small} after one funding cycle, so the position grows in dated steps.`;
  return `Make a second $${small} deposit into ${name} on ${chain} a week after the first, so the position grows in dated steps.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL and age), never from a hand-written list
 * of names. It never promises an airdrop: it says what to do, what it costs and how long it takes.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(p);
  const weekly = Math.max(20, Math.round(capital / 5));
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, keep its seed phrase offline, and send a $1 test transaction to ${chain} first so a wrong address costs $1, not the farm.`,
      cost: `${gas} for the test, then ${gas} to fund the wallet`,
      time: '10 minutes',
    },
    { text: actionFor(p, capital, chain), cost: `$${capital} of capital and ${gas}`, time: '15 minutes to set up' },
    { text: secondActionFor(p, capital, chain), cost: `$${Math.max(20, Math.round(capital / 4))} of capital and ${gas}`, time: '10 minutes' },
    {
      text: `Repeat one qualifying action each week for ${hold} days, such as a $${weekly} deposit, a swap or a vote, and skip any week the gas costs more than the action is worth.`,
      cost: `${gas} a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot, and do not withdraw early to chase a newer farm.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page from its own site and claim only from the link it publishes, never from a link in a message or a search result.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log, then unwind in reverse: claim first, withdraw second, and keep $5 of gas in the wallet until the last transaction clears.`,
      cost: `${gas} to unwind`,
      time: '15 minutes to unwind',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      ratio: p.tvl_usd > 0 ? round4(p.mcap_usd! / p.tvl_usd) : null,
    }));
}

/** The pre-token protocols set aside from the ranking, by TVL, with their reason. */
export function setAsideRows(snapshot: Snapshot): SetAsideRow[] {
  return snapshot.protocols
    .filter((p) => isPreToken(p) && !isRankable(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      reason: exclusionReason(p) ?? 'Set aside',
    }));
}

/** A board row's compact form for data.js, with its farm plan and comparables. */
export function radarRow(row: BoardRow, snapshot: Snapshot): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    watchlist: row.watchlist,
    comp_multiple: row.model.comp_multiple,
    comp_n: row.model.comp_n,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    comparables: comparablesFor(snapshot, row.category),
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const comps = computeComps(snapshot, model);
  const live = liveRows(snapshot);
  const setAside = setAsideRows(snapshot);
  const liveNoMcap = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd === null).length;
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug) && r.tvl_usd < snapshot.floor_usd).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    live_no_mcap: liveNoMcap,
    set_aside_size: setAside.length,
    global_median: comps.global_median,
    comps: comps.rows,
    rows: board.map((r) => radarRow(r, snapshot)),
    live,
    set_aside: setAside,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}

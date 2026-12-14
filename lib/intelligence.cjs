'use strict';

// QKC first-party research engine. Integer cents for allocations; no custody,
// transaction construction, signing, network access, or provider SDK dependency.
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const MAX_CENTS = 100_000_000;
const RULES = Object.freeze({
  minTvlUsd: 100_000,
  minVolumeUsd: 10_000,
  maxFeeDensityBps: 100,
  maxPoolShareBps: 3500,
  maxTokenShareBps: 5000,
  maxPoolTvlShareBps: 10,
  maxSnapshotAgeMs: 120_000
});
const cents = (v, name) => {
  if (!Number.isSafeInteger(v) || v < 0 || v > MAX_CENTS) {
    throw new RangeError('Invalid integer cents: ' + name);
  }
  return v;
};
const finite = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const cap = (value, bps) => Math.floor(value * bps / 10_000);
const clamp = (n, max) => Math.max(0, Math.min(max, n));
function inspectPool(p) {
  const reasons = [];
  const validAddress = typeof p?.address === 'string' && ADDRESS.test(p.address);
  const tokens = [p?.token_x, p?.token_y];
  const validTokens = tokens.every(t => typeof t?.address === 'string' && ADDRESS.test(t.address))
    && tokens[0].address !== tokens[1].address;
  const tvl = p?.tvl, volume = p?.volume?.['24h'], fees = p?.fees?.['24h'];
  if (!validAddress || !validTokens) reasons.push('INVALID_POOL_IDENTITY');
  if (p?.is_blacklisted !== false) reasons.push('BLACKLIST_STATUS_UNSAFE');
  if (!tokens.every(t => t?.is_verified === true)) reasons.push('TOKEN_NOT_VERIFIED');
  if (![tvl, volume, fees].every(finite) || tvl === 0) reasons.push('MISSING_OR_INVALID_METRICS');
  else {
    if (tvl < RULES.minTvlUsd) reasons.push('LOW_TVL');
    if (volume < RULES.minVolumeUsd) reasons.push('LOW_ACTIVITY');
    if (fees > volume) reasons.push('INCONSISTENT_FEES');
    if (fees / tvl * 10_000 > RULES.maxFeeDensityBps) reasons.push('EXTREME_FEE_DENSITY');
  }
  if (reasons.length) return {address: validAddress ? p.address : null, eligible:false, reasons};
  // Bounded integer score components. Historical observations, not forecast yield.
  const feeDensityBps = Math.floor(fees / tvl * 10_000);
  const turnoverBps = Math.floor(clamp(volume / tvl * 10_000, 10_000));
  const liquidityScore = Math.floor(clamp(Math.log10(tvl / RULES.minTvlUsd) * 10, 25));
  const feeScore = Math.floor(clamp(feeDensityBps, 45));
  const activityScore = Math.floor(turnoverBps * 30 / 10_000);
  return {address:p.address, name:typeof p.name==='string'?p.name.slice(0,80):p.address,
    eligible:true, reasons:[], tokens:tokens.map(t=>t.address), tvlUsd:tvl,
    volume24hUsd:volume, fees24hUsd:fees, feeDensityBps, turnoverBps,
    score:liquidityScore+feeScore+activityScore,
    components:{liquidity:liquidityScore,fees:feeScore,activity:activityScore}};
}
function planAllocation({pools, requestedCents, peakRemainingCents, lifetimeRemainingCents,
  actionCapCents, fetchedAt, now=Date.now()}) {
  if (!Array.isArray(pools) || pools.length > 100) throw new RangeError('Expected at most 100 candidate pools');
  const requested=cents(requestedCents,'requested');
  const peak=cents(peakRemainingCents,'peak remaining');
  const lifetime=cents(lifetimeRemainingCents,'lifetime remaining');
  const action=cents(actionCapCents,'action cap');
  const snapshot=Date.parse(fetchedAt);
  if (!Number.isFinite(now)||!Number.isFinite(snapshot)||snapshot>now+5000||
      now-snapshot>RULES.maxSnapshotAgeMs) throw new RangeError('Stale or invalid market snapshot');
  const budget=Math.min(requested,peak,lifetime);
  const reasons=[];
  if (budget<requested) reasons.push('DISCLOSURE_BUDGET_LIMIT');
  const counts=new Map();
  for(const p of pools) if(typeof p?.address==='string') counts.set(p.address,(counts.get(p.address)||0)+1);
  const scored=pools.map(p=> {
    const x=inspectPool(p);
    return counts.get(p?.address)>1?{address:x.address,eligible:false,reasons:['DUPLICATE_POOL_IDENTITY']}:x;
  });
  const ranked=scored.filter(x=>x.eligible).sort((a,b)=>b.score-a.score || (a.address<b.address?-1:a.address>b.address?1:0));
  const rejected=scored.filter(x=>!x.eligible);
  const poolLimit=cap(budget,RULES.maxPoolShareBps);
  const tokenLimit=cap(budget,RULES.maxTokenShareBps);
  let remaining=budget;
  const tokenExposure=new Map(), allocations=[];
  for (const p of ranked) {
    // Count the full proposed allocation against each non-USDC token. This is
    // a conservative concentration proxy, not a prediction of DLMM inventory.
    const constrained=p.tokens.filter(t=>t!==USDC);
    const tokenRoom=Math.min(budget,...constrained.map(t=>Math.max(0,tokenLimit-(tokenExposure.get(t)||0))));
    const capacity=Math.floor(Math.min(MAX_CENTS,p.tvlUsd*100*RULES.maxPoolTvlShareBps/10_000));
    const amount=Math.max(0,Math.min(remaining,action,poolLimit,tokenRoom,capacity));
    if(amount>0){
      allocations.push({...p,amountCents:amount,limits:{actionCents:action,poolCents:poolLimit,tokenRoomCents:tokenRoom,tvlCapacityCents:capacity}});
      remaining-=amount;
      for(const t of constrained) tokenExposure.set(t,(tokenExposure.get(t)||0)+amount);
    }
  }
  if(remaining>0)reasons.push('UNALLOCATED_CAPITAL');
  return {version:'qkc-allocation-v1',mode:'research-only',executionEnabled:false,
    fetchedAt:new Date(snapshot).toISOString(),requestedCents:requested,eligibleBudgetCents:budget,
    allocatedCents:budget-remaining,unallocatedCents:requested-(budget-remaining),reasons,
    agents:{
      scout:{candidates:pools.length,eligible:ranked.length,rejected:rejected.length},
      sentinel:{perActionCapCents:action,perPoolCapCents:poolLimit,perNonUsdcTokenCapCents:tokenLimit,
        proposedTokenExposureCents:Object.fromEntries(tokenExposure)},
      veil:{peakRemainingBeforeCents:peak,lifetimeRemainingBeforeCents:lifetime,
        peakRemainingAfterCents:peak-(budget-remaining),lifetimeRemainingAfterCents:lifetime-(budget-remaining)}
    },allocations,ranked,rejected};
}
module.exports={RULES,USDC,inspectPool,planAllocation};

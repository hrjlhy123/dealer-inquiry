import {publicLink} from '../worker/transport.js'
import {vinPattern} from './inquiry-input.js'

// Ordinal priorities, not probabilities. Prior receipts came from these
// combinations. A provider credit by itself never qualifies a dealership.
const priorities=new Map([
  ['Overfuel:availability',4],
  ['Dealer Alchemist:availability',3],
  ['Dealer Alchemist:price',2],
  ['Dealer Alchemist:contact',1]
])
export function priority(platform,purpose){
  return priorities.get(platform+':'+purpose)||0
}
export function siteKey(url){
  const safe=publicLink(url)
  return safe?new URL(safe).hostname.replace(/^www\./,''):''
}

export function assess(r){
  const no=reason=>({eligible:false,reason,score:0})
  if(!r||r.mode!=='inspect'||r.submitted!==false||r.confirmed!==false)return no('invalidCheck')
  if(r.code!=='formFound')return no(r.code||'noForm')
  const host=siteKey(r.website)
  if(!host||host!==siteKey(r.details))return no('siteMismatch')
  const vin=r.vehicle?.vin
  if(typeof vin!=='string'||vin.length!==17||!vinPattern.test(vin))return no('missingVin')
  const s=r.strategy
  if(!s?.complete||!['inline','dialog'].includes(s.route))return no('incompleteForm')
  const score=priority(r.platform,s.purpose)
  if(!score)return no('unprovenRoute')
  return {eligible:true,reason:'trialPassed',score}
}

export function samePlan(a,b){
  return !!(a?.strategy&&b?.strategy&&siteKey(a.website)&&siteKey(a.website)===siteKey(b.website)&&
    a.platform===b.platform&&a.details===b.details&&a.vehicle?.vin===b.vehicle?.vin&&
    a.strategy.complete&&b.strategy.complete&&a.strategy.route===b.strategy.route&&
    a.strategy.purpose===b.strategy.purpose&&a.strategy.signature===b.strategy.signature)
}

export function rankChecks(pairs,limit=10){
  if(!Number.isInteger(limit)||limit<1)return []
  const stable=pairs.filter(([a,b])=>assess(a).eligible&&assess(b).eligible&&samePlan(a,b))
    .map(([a])=>a).sort((a,b)=>assess(b).score-assess(a).score)
  const sites=new Set(),vehicles=new Set(),chosen=[]
  for(const item of stable){
    const key=siteKey(item.website),vin=item.vehicle.vin.toUpperCase()
    if(sites.has(key)||vehicles.has(vin))continue
    sites.add(key)
    vehicles.add(vin)
    chosen.push(item)
    if(chosen.length===Math.min(10,limit))break
  }
  return chosen
}

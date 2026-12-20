import {readFileSync,readdirSync} from 'node:fs'
import {homepage} from '../worker/transport.js'
import {inspectInquiry,performInquiry,launchInquiryBrowser} from './inquiry-engine.js'
import {inquiryLedger} from './inquiry-ledger.js'
import {assess,rankChecks,samePlan,siteKey} from './inquiry-ranking.js'

// Keep the assessment samples out of new batches, even in a fresh checkout.
export function history(){
  const sites=new Set(),vins=new Set()
  const root=new URL('../',import.meta.url)
  for(const name of readdirSync(root).filter(s=>/^live-results(?:-\d+)?\.json$/.test(s))){
    const data=JSON.parse(readFileSync(new URL(name,root),'utf8'))
    for(const row of data.results){
      sites.add(siteKey(row.homepage))
      const vin=row.vin||row.vehicle?.vin
      if(vin)vins.add(vin.toUpperCase())
    }
  }
  return {sites,vins}
}

export async function screen(websites,options={}){
  const {ledger=inquiryLedger(),past=history(),inspect=inspectInquiry,progress=()=>{}}=options
  const rows=[],seen=new Set()
  for(const input of websites){
    const website=homepage(input),key=siteKey(website)
    const reason=!website?'invalid':seen.has(key)||past.sites.has(key)||ledger.has(website)?'duplicate':''
    rows.push({website,checks:[],reason})
    if(key)seen.add(key)
  }
  // A failed check never triggers another visit. Only inspect a second
  // time after the first pass has finished for every qualifying site.
  for(const round of [1,2]){
    for(const row of rows){
      if(row.reason)continue
      progress({step:'inspect',round,website:row.website})
      const check=await inspect(row.website,options)
      if(check.mode!=='inspect'||check.submitted!==false||check.confirmed!==false)throw Error('Inspection invariant failed')
      row.checks.push(check)
      const verdict=assess(check)
      if(!verdict.eligible)row.reason=verdict.reason
      else if(check.website!==row.website)row.reason='siteMismatch'
      else if(past.vins.has(check.vehicle.vin.toUpperCase()))row.reason='duplicateVIN'
      else if(round===2&&!samePlan(row.checks[0],check))row.reason='planChanged'
    }
  }
  const selected=rankChecks(rows.filter(r=>!r.reason).map(r=>r.checks))
  for(const row of rows){
    const i=selected.indexOf(row.checks[0])
    if(!row.reason)row.reason=i<0?'notSelected':'selected'
    if(i>=0)row.rank=i+1
  }
  const pairs=selected.map(item=>rows.find(r=>r.checks[0]===item).checks)
  return {rows,selected,pairs}
}

// Freeze the list before the first real attempt. No replacement after a
// failure, no retry on an absent receipt, and no parallel live submissions.
export async function submitSelected(pairs,options){
  if(options?.authorized!==true)throw Error('Live permission required')
  const {past=history(),ledger=inquiryLedger(),progress=()=>{}}=options
  const frozen=rankChecks(structuredClone(pairs))
  if(frozen.length!==pairs.length||pairs.some(([a,b])=>!(Date.parse(a.finishedAt)<Date.parse(b.finishedAt)))||
     frozen.some(r=>past.sites.has(siteKey(r.website))||past.vins.has(r.vehicle.vin.toUpperCase())))
    throw Error('Invalid selection')
  const results=[]
  for(const expected of frozen){
    const website=expected.website
    progress({step:'start',website})
    const result=await performInquiry({mode:'auto',website,confirmed:true},{...options,ledger,expected})
    results.push(result)
    progress({step:'finished',website,result})
  }
  return results
}

export async function runBatch(filename,authorized=false){
  const websites=readFileSync(filename,'utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  if(!websites.length)throw Error('Empty list')
  const browser=await launchInquiryBrowser()
  try{
    const options={browser,authorized,progress:({step,website,round,result})=>{
      console.error([step,round,website,result?.code].filter(Boolean).join(' '))
    }}
    const {rows,selected,pairs}=await screen(websites,options)
    const plan=selected.map(r=>r.website)
    console.error('Selected',JSON.stringify(plan))
    const results=authorized?await submitSelected(pairs,options):[]
    return {mode:authorized?'ranked':'inspect',candidates:rows.length,selected:plan,
      sent:results.filter(r=>r.submitted).length,receipts:results.filter(r=>r.confirmed).length,
      checks:rows,results}
  }finally{await browser.close()}
}

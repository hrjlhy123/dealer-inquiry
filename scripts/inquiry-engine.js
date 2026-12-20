import {chromium} from 'playwright-core'
import {extractPage} from '../worker/extract.js'
import {publicLink} from '../worker/transport.js'
import {failInquiry,parseInquiry,vinPattern} from './inquiry-input.js'
import {networkGuard} from './inquiry-network.js'
import {inquiryLedger} from './inquiry-ledger.js'
import {alchemistDetail} from './inquiry-alchemist.js'
import {withWidgetLinks} from './inquiry-widgets.js'
import {identifyPlatform,profiles,rankInventoryLinks,publishedVehicles} from './inquiry-platforms.js'
import {checkPage,describeStrategy,discoverForm,fillForm,receipt,dismissNotice} from './inquiry-form.js'
import {assess,samePlan} from './inquiry-ranking.js'

export async function launchInquiryBrowser() {
  for(const channel of ['chrome','msedge',undefined]) {
    try {
      return await chromium.launch({channel,headless:true,chromiumSandbox:true,timeout:12000,
        args:['--disable-background-networking','--disable-extensions','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']})
    }catch{}
  }
  failInquiry('browser')
}
const clean=s=>(s||'').replace(/\s+/g,' ').trim()
const normal=s=>clean(s).toLowerCase().replace(/[^a-z0-9]/g,'')
const nonNew=/\b(?:used|pre[ -]?owned|certified|cpo|sold|unavailable|out of stock|in transit|reserved|sale pending|coming soon)\b/i
const any={anyNew:true,make:'',model:'',trim:'',year:''}
export function findZip(info,text) {
  const value=info?.zip?.match(/^\d{5}$/)?.[0]
  return value || text.match(/\b[A-Z]{2},?\s+(\d{5})(?:-\d{4})?\b/)?.[1]||''
}
function inventories(doc,platform) {
  return rankInventoryLinks(doc.choices.filter(u=>!nonNew.test(u)),platform)
}
function candidates(doc,platform) {
  const score=item=>(item.vin?8:0)+(item.newEvidence?4:0)+(profiles[platform]?.detail.test(new URL(item.details).pathname)?2:0)+(item.trusted?1:0)
  return doc.items.filter(item=>!item.negative && (item.vin || item.stock || (item.year && item.title)))
    .filter(item=>{
      if(platform!=='Dealer Alchemist'||!doc.url)return true
      const link=new URL(item.details)
      // Year/model filter links are inventory searches, even when their
      // label looks like a specific vehicle. Keep genuine VIN detail links.
      return link.pathname!==new URL(doc.url).pathname ||
        !!link.pathname.match(vinPattern) || link.searchParams.has('vin')
    })
    .sort((a,b)=>score(b)-score(a))
}
function identify(detail,chosen,mode) {
  const title=clean(detail.title).slice(0,130)
  const path=decodeURI(new URL(detail.url).pathname)
  const first=detail.items.find(row=>chosen.vin&&row.vin===chosen.vin) ||
    detail.items.find(row=>row.details===detail.url) ||
    detail.items.find(row=>new URL(row.details).pathname===new URL(detail.url).pathname)
  const vin=(detail.text.match(/\bVIN(?:\s*(?:#|number))?\s*[:#\s-]*([A-HJ-NPR-Z0-9]{13}\d{4})\b/i)?.[1]||
     path.match(vinPattern)?.[0]||first?.vin||detail.text.match(vinPattern)?.[0]||'').toUpperCase()
  if(!title || detail.rejected || first?.negative || nonNew.test(title+' '+path) ||
      /\b(?:sold out|vehicle (?:is )?(?:sold|no longer available)|sold vehicle)\b/i.test(detail.text.slice(0,1800))) failInquiry('vehicle')
  if(chosen.vin && chosen.vin.toUpperCase()!==vin) failInquiry('vehicle')
  if(!chosen.vin && chosen.stock && !normal(detail.text+' '+path).includes(normal(chosen.stock))) failInquiry('vehicle')
  if(mode==='price'&&!chosen.vin&&!chosen.stock&&!normal(title+' '+path).includes(normal(chosen.title))) failInquiry('vehicle')
  if(!vin && !chosen.stock && !/\b20[1-3]\d\b/.test(title))failInquiry('vehicle')
  const evidenced=/\bnew\b/i.test(title+' '+path) || first?.newEvidence || chosen.newEvidence ||
    /\bcondition\s*:?\s*new\b/i.test(detail.text) || /"itemCondition"\s*:\s*"(?:https?:\/\/schema.org\/)?NewCondition"/i.test(detail.body)
  if(!evidenced || /\bcondition\s*:?\s*(?:used|pre[ -]?owned|certified)\b/i.test(detail.text.slice(0,2000)))failInquiry('vehicle')
  if(!/\b20[1-3]\d\b/.test(title) && !first?.vin && !detail.text.match(vinPattern) && !chosen.stock)failInquiry('vehicle')
  return {title:mode==='price'?chosen.title:title,vin,stock:chosen.stock||first?.stock||'',details:detail.url}
}

export const performInquiry=(payload,options)=>runInquiry(payload,options,false)

// A price dialog can add its own title and fragment to the current VIN page.
export function sameVehiclePage(initial,current,car,form){
  if(current.split('#')[0]===initial.split('#')[0])return true
  if(!form.priceDialog||!car.vin)return false
  const before=new URL(initial),after=new URL(current)
  return !before.search && before.origin===after.origin && before.pathname===after.pathname &&
    before.pathname.split('/').filter(Boolean).at(-1)?.toUpperCase()===car.vin &&
    after.hash==='#contact' && [...after.searchParams].length===1 && after.searchParams.get('title')==='Unlock Price'
}

// The example builder has no submission path. Disconnect the page before
// testing field compatibility so form input cannot trigger a network request.
export function inspectInquiry(website,options){
  return runInquiry({mode:'auto',website,confirmed:true},options,true)
}
async function runInquiry(payload,{browser,send,update=()=>{},receiptMs=25000,settleMs=900,allowContact=false,allowInquiryUpdates=false,ledger,expected}={},inspection=false) {
  const job=parseInquiry(payload)
  const guard=networkGuard(job.website,job.contact,send,inspection)
  const {state}=guard
  const attempts=!inspection && job.mode==='auto' && (ledger || (!send && inquiryLedger()))
  if(attempts) state.claim=()=>attempts.claim(job.website)
  let context,instance,zip=''
  const result={mode:inspection?'inspect':job.mode,status:'not_sent',code:'',confirmed:false,submitted:false,step:'home',website:job.website,inventory:'',details:'',vehicle:null}
  function step(name) {
    result.step=name
    update({...result,status:'working'})
  }
  async function run(){
    if(expected&&(!attempts||inspection||!assess(expected).eligible||expected.website!==job.website))failInquiry('planChanged')
    if(attempts && attempts.has(job.website))failInquiry('duplicate')
    step(job.mode==='auto'?'home':'detail')
    const engine=browser||(instance=await launchInquiryBrowser())
    context=await engine.newContext({acceptDownloads:false,serviceWorkers:'block',permissions:[],viewport:{width:1440,height:1050}})
    await context.route('**/*',guard.routeRequest)
    await context.routeWebSocket('**/*',socket=>socket.close())
    const page=await context.newPage()
    context.on('page',p=>{if(p!==page)void p.close().catch(()=>{})})
    page.setDefaultTimeout(3500)
    page.on('dialog',d=>void d.dismiss().catch(()=>{}))
    async function visit(url,kind,render=false,depth=0) {
      const target=publicLink(url,job.website)
      if(!target)failInquiry('unsafe')
      // Most dealer sites already include navigation and listings in the
      // HTML. Load those two documents without subresources first. Render
      // normally when links are missing, and always render the actual VDP.
      state.navigationOnly=kind!=='detail' && !render
      state.detail=kind==='detail'
      state.preparing=kind==='detail' && !inspection
      state.redirectURL=''
      const res=await page.goto(target,{waitUntil:'domcontentloaded',timeout:42000}).catch(error=>{
        if(!state.redirectURL)throw error
      })
      if(state.blocked)failInquiry(state.blocked)
      if(state.redirectURL) {
        if(depth>=4)failInquiry('network')
        return visit(state.redirectURL,kind,render,depth+1)
      }
      if(!res?.ok())failInquiry('access')
      if(settleMs) await page.waitForTimeout(state.navigationOnly?Math.min(settleMs,100):settleMs)
      const real=publicLink(page.url(),job.website)
      if(!real)failInquiry('unsafe')
      const snapshot=async()=>{
        const text=await checkPage(page)
        const body=await page.content()
        if(body.length>9_000_000)failInquiry('unreadable')
        if(!result.platform)result.platform=identifyPlatform(body)?.platform||''
        state.platform=result.platform
        const extracted=extractPage({url:real,body,checked:Math.floor(Date.now()/1000)},any,kind)
        const doc=withWidgetLinks(extracted,body,real,kind,result.platform)
        zip=zip||findZip(doc.info,text)
        const view={...doc,text,body,url:real}
        return kind==='detail' && result.platform==='Dealer Alchemist'?alchemistDetail(view):view
      }
      let doc=await snapshot()
      const missing=(kind==='home'&&!inventories(doc).length)||(kind==='inventory'&&!candidates(doc,result.platform).length)
      if(missing && state.navigationOnly && kind==='inventory' && result.platform==='Dealer Alchemist'){
        const items=await publishedVehicles(doc.body,real,guard.readPublishedMap)
        if(items.length) {
          result.inventorySource='linked vehicle sitemap'
          return {...doc,items}
        }
      }
      if(missing && state.navigationOnly)return visit(real,kind,true)
      if(settleMs && missing) {
        await page.waitForTimeout(1700)
        doc=await snapshot()
      }
      return doc
    }
    let chosen=job.vehicle,alternatives=[]
    if(job.mode==='auto') {
      const home=await visit(job.website,'home')
      const choices=inventories(home,result.platform)
      if(!choices.length) failInquiry('inventory')
      step('inventory')
      const visited=new Set()
      for(const url of choices) {
        if(visited.size===3)break
        // Keep distinct stock filters. Normalize only the comparison key,
        // preserving the dealer's original URL for navigation and access checks.
        const {pathname,searchParams}=new URL(url)
        for(const key of [...searchParams.keys()]){
          if(/^(?:utm_.*|gclid|fbclid|msclkid|intcmp)$/i.test(key))searchParams.delete(key)
        }
        searchParams.sort()
        const key=pathname.replace(/\/$/,'')+'?'+searchParams.toString()
        if(visited.has(key))continue
        visited.add(key)
        result.inventory=url
        const stock=await visit(url,'inventory')
        result.inventory=stock.url
        const rows=candidates(stock,result.platform).filter(item=>item.details!==home.url && item.details!==stock.url)
        chosen=rows[0]
        if(chosen && result.inventorySource)alternatives=rows.slice(1,5)
        if(chosen && result.platform==='Fox Dealer'){
          const model=row=>new URL(row.details).pathname.match(/\/new-20\d\d-([^-]+-[^-]+)/i)?.[1]?.toLowerCase()
          const other=rows.find(row=>row.vin && row.vin!==chosen.vin && row.newEvidence && model(row) && model(row)!==model(chosen))
          if(other)alternatives=[other]
        }
        if(chosen) break
      }
      if(!chosen)failInquiry('noVehicle')
    }
    let detail,car,form
    for(;;) {
      result.vehicle=null
      result.details=chosen.details
      step('detail')
      detail=await visit(chosen.details,'detail')
      try {
        car=identify(detail,chosen,job.mode)
        result.vehicle=car
        result.details=car.details
        step('form')
        form=await discoverForm(page,result.platform,car)
        break
      }
      catch(e) {
        // Another listing can have a different set of inquiry controls.
        // Never try another vehicle after setup, contact entry or dispatch.
        const missingForm=e.inquiryCode==='noForm' &&
          (result.platform==='Fox Dealer'||result.inventorySource==='linked vehicle sitemap') &&
          !result.skippedListings?.some(r=>r.reason==='noForm')
        if((e.inquiryCode!=='vehicle'&&!missingForm)||!alternatives.length||state.personal||state.setupCount||state.attempted||state.blocked)throw e
        await guard.finishSetup()
        if(state.setupCount)throw e
        result.skippedListings??=[]
        result.skippedListings.push({vin:chosen.vin,reason:e.inquiryCode})
        chosen=alternatives.shift()
      }
    }
    await guard.finishSetup()
    if(!sameVehiclePage(detail.url,page.url(),car,form))failInquiry('vehicle')
    if(expected&&(expected.details!==result.details||expected.vehicle.vin!==car.vin||
        expected.platform!==result.platform||expected.strategy.purpose!==form.purpose))failInquiry('planChanged')
    if(inspection){
      state.disconnected=true
      await context.setOffline(true)
    }
    state.personal=true
    const allowUpdates=job.mode==='auto' && result.platform==='Dealer Tower' && allowInquiryUpdates===true
    const button=await fillForm(page,form,job,car,zip,job.mode==='auto' && allowContact===true,allowUpdates)
    await dismissNotice(page)
    await button.evaluate(element=>element.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}))
    if(job.mode==='auto' && zip) result.dealerZip=zip
    if(state.blocked)failInquiry(state.blocked)
    const before=await checkPage(page)
    if(receipt(before)) failInquiry('priorReceipt')
    if(!sameVehiclePage(detail.url,page.url(),car,form))failInquiry('vehicle')
    if(inspection||expected){
      try { await button.click({trial:true,timeout:8500}) }
      catch(error){
        if(process.env.FIXTURE_TRACE==='1')console.warn(error.message.split('\n').filter(s=>s.includes('intercepts pointer events')).at(-1)?.slice(0,220))
        failInquiry('button')
      }
      result.strategy=await describeStrategy(form,job.contact)
      if(inspection){
        result.code='formFound'
        return
      }
      if(!samePlan(expected,result)||!sameVehiclePage(detail.url,page.url(),car,form))failInquiry('planChanged')
      // In ranked mode even a click with an uncertain outcome consumes
      // this site's one attempt. Keep the transport's one-POST guard.
      if(!attempts.claim(job.website))failInquiry('duplicate')
      state.claim=()=>true
    }
    step('send')
    state.armed=true
    try { await button.click({timeout:12000,noWaitAfter:true}) }
    catch(e) {
      if(send && process.env.FIXTURE_TRACE==='1')console.warn(e.message.slice(0,1050))
      if(!state.attempted) failInquiry('button')
    }
    step('receipt')
    const end=Date.now()+receiptMs
    do {
      if(state.blocked)failInquiry(state.blocked)
      let text=''
      try {text=await checkPage(page)}catch(e){if(e.inquiryCode)throw e}
      const evidence=receipt(text)
      if(state.attempted && state.accepted && evidence && !receipt(before)) {
        result.status='confirmed'
        result.confirmed=true
        result.code=evidence
        // Keep just the acknowledgment phrase, never the surrounding page
        // which may repeat the user's name or other contact information.
        const excerpt=text.replace(/\s+/g,' ').match(/\b(?:thank you for (?:your (?:request|inquiry|message|submission)|contacting us)|(?:we(?:'ve|’ve| have)?|we have) (?:successfully )?received your (?:inquiry|request|information|message|form)|your (?:request|inquiry|form|message) (?:has been |was )?(?:received|submitted|sent))/i)
        if(excerpt)result.receiptText=excerpt[0]
        return
      }
      if(state.response>=400)failInquiry('rejected')
      await page.waitForTimeout(160)
    }while(Date.now()<end)
    failInquiry(state.attempted?'noReceipt':'noDispatch')
  }
  let timer
  try {
    await Promise.race([run(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Object.assign(Error('deadline'),{inquiryCode:'timeout'})),135000)
    })])
  } catch(error){
    if(process.env.FIXTURE_TRACE==='1')console.warn(result.step,error.name,error.message.slice(0,250))
    result.code=state.blocked||error.inquiryCode||(error.name==='TimeoutError'?'timeout':'network')
    result.status=state.attempted?'unconfirmed':['rules','access','consent','unsafe','challenge'].includes(result.code)?'blocked':'not_sent'
  } finally {
    clearTimeout(timer)
    state.armed=false
    state.disconnected=true
    result.submitted=state.attempted
    result.finishedAt=new Date().toISOString()
    if(state.setupCount)result.formSetup={requests:state.setupCount,lastStatus:state.setupStatus||null}
    if(state.response)result.httpStatus=state.response
    if(state.documentStatus && !state.attempted)result.documentStatus=state.documentStatus
    await context?.close().catch(()=>{})
    await instance?.close().catch(()=>{})
  }
  return result
}

import {Agent,request} from 'node:https'
import {createGunzip,createBrotliDecompress,createInflate} from 'node:zlib'
import robotsParser from 'robots-parser'
import {setTimeout as wait} from 'node:timers/promises'
import {publicLink} from '../worker/transport.js'
import {external} from './public-fetch.js'
import {failInquiry} from './inquiry-input.js'

// Reuse connections for page assets. A large script bundle should not cause
// a burst of new TLS handshakes that competes with the actual form.
const resources=new Agent({keepAlive:true,maxSockets:8,maxFreeSockets:3,maxTotalSockets:40,timeout:18000})
// Every connection is made through a public-address lookup and native TLS.
// This client never follows a redirect itself. Chromium applies the site's
// cookies and form navigation inside a temporary, isolated browser context.
export function fetchPublic({url,method,headers,body,salesRequest=false}) {
  return new Promise((resolve,reject)=>{
    const asset=method==='GET'&&!headers.accept?.includes('text/html')&&/\.(?:js|css)$/i.test(new URL(url).pathname)
    // Give one dispatched inquiry time to return a receipt. Never resend it.
    const timeout=method==='POST'&&salesRequest?22000:
      method==='GET' && (headers.accept?.includes('text/html')||new URL(url).pathname==='/robots.txt')?30000:asset?20000:12000
    const client=request(url,{method,headers,lookup:external,agent:asset?resources:false,signal:AbortSignal.timeout(timeout)},async res=>{
      const h={...res.headers}
      const decode={gzip:createGunzip,br:createBrotliDecompress,deflate:createInflate}[h['content-encoding']]
      const source=decode?res.pipe(decode()):res
      if(decode) res.on('error',err=>source.destroy(err))
      const pieces=[]
      let size=0
      try {
        for await(const chunk of source) {
          size+=chunk.length
          if(size>6_000_000) throw Error('size')
          pieces.push(chunk)
        }
        for(const key of ['content-encoding','transfer-encoding','content-length','connection','keep-alive','alt-svc','report-to','nel']) delete h[key]
        for(const key of Object.keys(h)) if(Array.isArray(h[key])) h[key]=h[key].join(key==='set-cookie'?'\n':', ')
        resolve({status:res.statusCode,headers:h,body:Buffer.concat(pieces)})
      }catch(e){res.destroy();reject(e)}
    })
    client.once('error',reject)
    client.end(body)
  })
}

const denied=new Set([401,403,407,429,451])
const sensitive=/credit[-_/]?app|financ(?:e|ing)|payment|deposit|checkout|login|account|register|newsletter|subscribe|unsubscribe|trade[-_]?in|service[-_]?appointment|test[-_]?drive|delete|logout|analytics|telemetry|tracking|beacon|statistics|sign[-_]?up/i
const safeReadHeaders=['user-agent','accept','accept-language','content-type','origin','referer','cookie','x-requested-with','x-csrf-token','x-xsrf-token','requestverificationtoken']
const safeAsset=['stylesheet','script']

// Overfuel renders the drawer using a public form definition. Only permit
// browser-initiated reads from the active dealer VDP, before data entry.
export function publicFormModule(url,platform) {
  const u=new URL(url)
  return platform==='Overfuel' && u.origin==='https://api.overfuel.com' && !u.search && !u.hash &&
    /^\/api\/1\.0\/dealers\/\d+\/crm\/forms\/module\/(?:ConfirmAvailability|UnlockPrice|CheckAvailability|RequestQuote|AskQuestion)$/.test(u.pathname)
}

// A POST is not necessarily a sales lead. Permit a small class of form
// preparation calls before filling anything. Unknown actions stay closed.
const setupAction=/^\/(?:api\/)?(?:(?:v\d+\/)?(?:forms?\/)?(?:prepare|init|initialize|loadform|getform|getformconfig|formconfig|formsetup|initform|initializeform)|forms?\/(?:config|settings|load))\/?$/i
const setupKey=/^(?:formId|formType|vehicleId|vin|stockNumber|locale|language|modelYear)$/i
export function formSetupRequest(url,kind,contentType='',body=null){
  if(!['fetch','xhr'].includes(kind) || !setupAction.test(url.pathname) ||
     url.search || url.hash || url.protocol!=='https:' || body?.length>4096)return false
  if(!body?.length)return true
  const type=contentType.split(';')[0].trim().toLowerCase()
  const text=body.toString('utf8')
  let fields
  if(type==='application/json'){
    let value
    try{value=JSON.parse(text)}catch{return false}
    if(!value || Array.isArray(value)||typeof value!=='object')return false
    fields=Object.entries(value)
  }else if(type==='application/x-www-form-urlencoded'){
    fields=[...new URLSearchParams(text)]
  }else return false
  return fields.length<=7 && new Set(fields.map(([k])=>k.toLowerCase())).size===fields.length &&
    fields.every(([k,v])=>setupKey.test(k) && (typeof v==='string'||Number.isSafeInteger(v)) &&
      /^[a-z0-9_-]{1,64}$/i.test(String(v)))
}
// Keep the site's own form headers on requests from this page to the
// exact same origin. Each run uses a fresh, empty browser context. Node
// manages framing. Never forward application headers to asset providers.
export function requestHeaders(source,same,firstParty){
  const headers={}
  const transport=/^(?:host|connection|content-length|transfer-encoding|te|trailer|upgrade|accept-encoding|keep-alive|expect|forwarded|via|proxy-.*|x-forwarded-.*|oai-.*|:.*)$/i
  for(const [name,value] of Object.entries(source)){
    if(!value || transport.test(name))continue
    if(same ? firstParty||safeReadHeaders.includes(name) : ['user-agent','accept'].includes(name))headers[name]=value
  }
  headers['accept-encoding']='identity'
  return headers
}
export function networkGuard(home,contact,send=fetchPublic,readOnly=false) {
  const state={armed:false,personal:false,attempted:false,accepted:false,blocked:'',response:0,requests:0,
    preparing:false,setupCount:0,setupStatus:0}
  const pendingSetup=new Set(),setupPaths=new Set()
  const rules=new Map(),last=new Map()
  const own=u=>!!publicLink(u,home)&&u.startsWith('https://')
  const baseHost=new URL(home).hostname.replace(/^www\./,'')
  const dealer=u=>new URL(u).hostname.replace(/^www\./,'')===baseHost
  const nowAllowed=async(url,agent)=>{
    const origin=new URL(url).origin
    if(!rules.has(origin)){
      rules.set(origin,(async()=>{
        let target=origin+'/robots.txt'
        for(let i=0;i<4;i++) {
          const policyRequest={url:target,method:'GET',headers:{'user-agent':agent,accept:'text/plain'}}
          let r
          try{r=await send(policyRequest)}
          catch(err){
            // Only retry a timed-out policy GET before any possible write.
            if(!['ABORT_ERR','ETIMEDOUT'].includes(err.code)||state.disconnected||state.personal||state.setupCount||state.attempted)throw err
            await wait(1000)
            if(state.disconnected)throw err
            r=await send(policyRequest)
          }
          if([404,410].includes(r.status)) return robotsParser(origin+'/robots.txt','')
          if(r.status>=300&&r.status<400&&r.headers.location) {
            target=publicLink(r.headers.location,target)
            if(!target || !own(target)) failInquiry('rules')
            continue
          }
          if(r.status!==200||/^\s*</.test(r.body.toString().slice(0,250))) failInquiry('rules')
          return robotsParser(origin+'/robots.txt',r.body.toString())
        }
        failInquiry('rules')
      })())
    }
    const rule=await rules.get(origin)
    if(!rule.isAllowed(url,'DealerAtlas')) failInquiry('rules')
    const ms=1000*(rule.getCrawlDelay('DealerAtlas')||0)
    if(ms>10000) failInquiry('rules')
    const at=Math.max(Date.now(),(last.get(origin)||0)+Math.max(250,ms))
    last.set(origin,at)
    if(at>Date.now()) await wait(at-Date.now())
  }

  function hasContact(body) {
    const text=body?.toString('utf8')||''
    let decoded=text
    try{decoded=decodeURIComponent(text.replaceAll('+',' '))}catch{}
    return decoded.toLowerCase().includes(contact.email.toLowerCase()) ||
      decoded.replace(/\D/g,'').includes(contact.phone.replace(/\D/g,''))
  }
  function routeRequest(route) {
    const preparing=state.preparing && !readOnly && route.request().method()==='POST'
    const work=handle(route,preparing)
    if(!preparing)return work
    pendingSetup.add(work)
    return work.finally(()=>pendingSetup.delete(work))
  }
  async function finishSetup(){
    state.preparing=false
    await Promise.all(pendingSetup)
    if(state.blocked)failInquiry(state.blocked)
  }
  async function handle(route,preparing) {
    const req=route.request(),url=req.url(),method=req.method(),kind=req.resourceType()
    let main=kind==='document'
    const post=method==='POST'
    let setup=false
    const abort=async(code)=>{
      if(code && !state.blocked) state.blocked=code
      await route.abort().catch(()=>{})
    }
    try{
      if(state.disconnected || (readOnly && method!=='GET' && method!=='HEAD'))return abort()
      if(main)main=!req.frame().parentFrame()
      if(state.navigationOnly && !main)return abort()
      if(!url.startsWith('https://') || !publicLink(url)) return abort(main?'unsafe':'')
      if(!['GET','HEAD','POST'].includes(method)) return abort()
      const same=own(url)
      const formRead=!same && state.detail && !state.personal && method==='GET' && ['xhr','fetch'].includes(kind)
        && publicFormModule(url,state.platform) && !req.frame().parentFrame() && dealer(req.frame().url())
      if(!same && ((!safeAsset.includes(kind)&&!formRead)||state.personal||method!=='GET')) return abort(main?'unsafe':'')
      if(!['document','script','stylesheet','xhr','fetch'].includes(kind)) return abort()
      if(main && !dealer(url)) return abort('unsafe')
      if(++state.requests>300)return abort(main?'network':'')
      const body=req.postDataBuffer()
      if(post) {
        if(state.attempted || !same || !dealer(url) || sensitive.test(new URL(url).pathname))return abort()
        if(preparing){
          if(state.personal||state.armed||req.frame().parentFrame()||hasContact(body))return abort()
        }else if(!state.armed || !body || body.length>3_000_000 || !hasContact(body))return abort()
      } else if(state.personal && (hasContact(Buffer.from(url)) || (!state.attempted && !safeAsset.includes(kind)))) return abort()
      const source=await req.allHeaders()
      const origin=new URL(url).origin
      const firstParty=same && dealer(url) && (post||kind==='xhr'||kind==='fetch') &&
        new URL(req.frame().url()).origin===origin && (!source.origin || source.origin===origin)
      if(post&&!firstParty)return abort(preparing?'':'unsafe')
      if(preparing){
        const target=new URL(url)
        if(!formSetupRequest(target,kind,source['content-type'],body))return abort()
        const key=target.pathname.toLowerCase().replace(/\/$/,'')
        if(setupPaths.has(key)||setupPaths.size>=4)return abort()
        setupPaths.add(key)
        setup=true
      }
      const headers=requestHeaders(source,same,firstParty)
      if(safeAsset.includes(kind))headers['accept-encoding']='gzip, deflate, br'
      if(formRead && source.origin===new URL(req.frame().url()).origin)headers.origin=source.origin
      if(main || post) await nowAllowed(url,headers['user-agent']||'DealerAtlas')
      if(state.disconnected)return abort()
      if(setup){
        if(state.armed||state.personal||state.attempted||state.blocked)return abort()
        state.setupCount++
      }else if(post) {
        if(!state.armed || state.attempted || state.blocked) return abort()
        if(state.claim && !state.claim())return abort('duplicate')
        state.attempted=true
        state.armed=false
      }
      const r=await send({method,url,headers,body:post?body:undefined,salesRequest:post&&!setup})
      if(main)state.documentStatus=r.status
      if(setup){
        state.setupStatus=r.status
        if(r.status<200 || r.status>=300)return abort(denied.has(r.status)?'access':'setupFailed')
      }else if(post) {
        state.response=r.status
        state.accepted=r.status>=200 && r.status<400 && ![307,308].includes(r.status)
      }
      if((main||post)&&denied.has(r.status)) return abort('access')
      if(r.status>=300 && r.status<400 && r.headers.location){
        const target=new URL(r.headers.location,url).href
        if(!own(target) || !dealer(target) || (post && [307,308].includes(r.status))) return abort((main||post)?'unsafe':'')
        // Re-enter the guarded navigation for a canonical homepage or VDP.
        // Playwright's route handler only runs for the first URL in a redirect.
        if(main && method==='GET' && !state.personal && !state.attempted){
          if(target===url&&!r.headers['set-cookie'])return abort('network')
          state.redirectURL=target
          // Let Chromium process the actual redirect status and cookies, but
          // dispatch Location through the same public/robots checks ourselves.
          const headers={...r.headers,'content-type':'text/html'}
          delete headers.location
          await route.fulfill({status:r.status,headers,body:''})
          return
        }
      }
      if(!same) delete r.headers['set-cookie']
      await route.fulfill(r)
    }catch(e){await abort((main||post)?e.inquiryCode||(['ABORT_ERR','ETIMEDOUT'].includes(e.code)?'timeout':'network'):'')}
  }
  async function readPublishedMap(url) {
    if(!own(url)||!dealer(url)||state.personal||state.disconnected||state.detail||state.attempted)return ''
    const u=new URL(url)
    if(u.search||u.hash|| !/\.xml$/i.test(u.pathname))return ''
    await nowAllowed(url,'DealerAtlas')
    if(state.disconnected)return ''
    const res=await send({method:'GET',url,headers:{'user-agent':'DealerAtlas',accept:'application/xml,text/xml'}})
    if(denied.has(res.status))failInquiry('access')
    return res.status===200 && /(?:application|text)\/xml/i.test(res.headers['content-type']||'')?res.body.toString('utf8'):''
  }
  return {state,routeRequest,finishSetup,readPublishedMap}
}

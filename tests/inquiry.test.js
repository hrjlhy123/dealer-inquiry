import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {inspectInquiry,launchInquiryBrowser,performInquiry} from '../scripts/inquiry-engine.js'
import {parseInquiry,testContact} from '../scripts/inquiry-input.js'
import {requestHeaders,formSetupRequest} from '../scripts/inquiry-network.js'
import {receipt,fieldKind,requiresConsent} from '../scripts/inquiry-form.js'
const vin='1FTFW3L53RKD71219'
const auto={mode:'auto',website:'https://one.example.org/',confirmed:true}
const price={...auto,mode:'price',vehicle:{title:'2026 Ford F-150',vin,stock:'',details:auto.website+'new/car-'+vin},
  contact:{first:'Avery',last:'Sample',email:'avery@example.org',phone:'2065550100',zip:'98121'}}
const input='<input required name="FirstName"><input name="last_name" required><input type="email" name="email" required><input type="tel" name="phone" required><input name="zipCode" required><textarea name="comments"></textarea>'
const button='<button type="submit">Request price</button>'
function fixture(kind,base){
  const events=[]
  const response=(text,status=200,headers={})=>({status,headers:{'content-type':'text/html; charset=utf-8',...headers},body:Buffer.from(text)})
  const send=async({url,method,body})=>{
    assert.equal(new URL(url).origin,new URL(base).origin)
    const path=new URL(url).pathname
    events.push({path,method,body:body?.toString()})
    if(path==='/robots.txt') return response(kind==='rules'?'User-agent: *\nDisallow: /':'User-agent: *\nAllow: /')
    if(path==='/')return response('<a href="/used/">Used vehicles</a><a href="/our-lot">All new cars</a><footer>Seattle, WA 98121</footer>',kind==='blocked'?403:200)
    if(path==='/our-lot'){
      const list='<a href="/used/2021-truck-1FTFW3L53RKD71010">Used Truck</a><a href="/new/car-'+vin+'">2026 Ford F-150</a>'
      return response(kind==='dynamic'?'<div id="cars"></div><script>setTimeout(()=>cars.innerHTML='+JSON.stringify(list)+',10)</script>':list)
    }
    if(path.startsWith('/new/car-')){
      const heading='<h1>New 2026 Ford F-150</h1><b>VIN: '+(kind==='wrong'?'1FTFW3L53RKD77777':vin)+'</b>'+(kind==='used'?'<p>Condition: Used</p>':'')
      const fields=kind==='labels'?'<label>First name<input name="a"></label><label>Last name<input name="b"></label><label>Email address<input name="c"></label><input type="tel" name="d">':input
      const form='<form id="contact-sales" method="post" action="'+(kind==='external'?'https://other.example.org/collect':'/sales')+'">'+
        (kind==='consent'?'<label><input type="checkbox" required>SMS marketing</label>':kind==='optin'?'<label><input type="checkbox" checked>Offers</label>':'')+
        (kind==='implied'?'<p>By submitting this form you agree to receive promotional texts.</p>':'')+fields+button+'</form>'
      if(kind.startsWith('prepare')){
        const prepare=kind==='prepareJSON'?
          "fetch('/api/forms/initialize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({formId:'sales'})})":
          "fetch('/prepare',{method:'POST'})"
        const submitTwice=kind==='prepareRace'?
          "document.querySelector('form').onsubmit=e=>{e.preventDefault();for(let i=0;i<2;i++)fetch('/sales',{method:'POST',body:new URLSearchParams(new FormData(e.target))}).then(r=>r.text()).then(t=>document.querySelector('output').innerHTML=t).catch(()=>{})}":''
        if(kind==='prepareModal')return response(heading+'<dialog>'+form+'</dialog><script>'+prepare+
          '.then(()=>{const b=document.createElement("button");b.textContent="Get ePrice";b.onclick=()=>document.querySelector("dialog").showModal();document.body.append(b)})</script>')
        if(kind==='prepareGuard')return response(heading+form+`<script>
          const ping=(path,body)=>fetch(path,{method:"POST",headers:{"content-type":"application/json"},body}).catch(()=>{})
          ping("https://external.example.org/prepare","{}")
          ping("/orders/prepare","{}")
          ping("/form/init",JSON.stringify({email:"someone@example.org"}))
          ping("/initialize","{}")
          ping("/initialize","{}")
          document.querySelector("form").oninput=()=>ping("/forms/config","{}")
        </script>`)
        return response(heading+form+'<output></output><script>'+prepare+'.catch(()=>{});'+submitTwice+'</script>')
      }
      if(kind==='missing')return response(heading)
      if(kind==='banner')return response(heading+form+'<aside id="cookie-notice" style="position:fixed;inset:0;background:white;z-index:100"><p>This website uses cookies</p><button onclick="this.parentNode.remove()">Reject non-essential cookies</button><button onclick="document.body.textContent=\'Wrong choice\'">Accept all</button></aside>')
      if(kind==='privacy')return response(heading+form+'<div id="consent-root"><div role="dialog" style="position:fixed;inset:0;background:white;z-index:100"><p>Privacy notice</p><button onclick="document.body.textContent=\'Wrong choice\'">Accept and Continue</button><button aria-label="Close Button" onclick="this.parentNode.remove()">×</button></div></div>')
      if(kind==='captcha')return response(heading+'<p>Verify you are human</p>'+form)
      if(kind==='modal')return response(heading+'<button onclick="document.querySelector(\'dialog\').showModal()">Get ePrice</button><dialog>'+form+'</dialog>')
      if(kind==='ajax')return response(heading+form+'<div id="ack"></div><script>document.querySelector("form").onsubmit=async e=>{e.preventDefault();const x=await fetch("/sales",{method:"POST",body:new URLSearchParams(new FormData(e.target))});document.querySelector("#ack").innerHTML=await x.text()}</script>')
      return response(heading+(kind==='prior'?'<p>Thank you for your inquiry.</p>':'')+form)
    }
    if(['/prepare','/api/forms/initialize','/initialize'].includes(path)){
      if(kind==='prepareDenied')return response('Rejected',401)
      if(kind==='prepareRedirect')return response('',307,{location:'/sales'})
      if(['prepareSlow','prepareModal'].includes(kind))await new Promise(resolve=>setTimeout(resolve,500))
      return response('Ready')
    }
    if(path==='/sales'&&method==='POST') {
      if(kind.startsWith('prepare')&&(!events.some(e=>['/prepare','/api/forms/initialize','/initialize'].includes(e.path))||kind==='prepareRejected'))return response('Denied',401)
      if(kind==='unauthorized') return response('Your inquiry has been received.',401)
      if(kind==='silent') return response('OK')
      if(kind==='error') return response('Thank you for your inquiry',500)
      if(kind==='redirect') return response('',303,{location:'/done'})
      return response('Your inquiry has been received.')
    }
    if(path==='/done')return response('Thank you for contacting us!')
    return response('Unrecognized page',404)
  }
  return {events,send}
}

test('a homepage alone determines the fixed test profile and manual input is validated',()=>{
  assert.deepEqual(parseInquiry({...auto,contact:price.contact}).contact,testContact)
  assert.throws(()=>parseInquiry({...price,confirmed:false}))
  assert.throws(()=>parseInquiry({...price,vehicle:{...price.vehicle,details:'https://bad.example.org/listing'}}))
  assert.throws(()=>parseInquiry({...auto,website:'https://127.0.0.1/'}))
  assert.equal(fieldKind({type:'text',hints:['given-name']}),'first')
  assert.equal(fieldKind({type:'tel',hints:['ZIP code']}),'zip')
  assert.equal(receipt('Thank you for visiting our site'),'')
  assert.equal(receipt('Could not submit. Your message was sent.'),'')
})
let browser
test('same-origin browser form metadata stays on the dealer origin and transport headers are not copied',()=>{
  const original={'x-form-version':'v3','content-length':'1',cookie:'fixture=1',accept:'text/html','x-forwarded-host':'bad.example.org'}
  const first=requestHeaders(original,true,true)
  assert.equal(first['x-form-version'],'v3')
  assert.equal(first['x-forwarded-host'],undefined)
  assert.equal(first['content-length'],undefined)
  assert.equal(requestHeaders(original,true,false)['x-form-version'],undefined)
  assert.deepEqual(requestHeaders(original,false,false),{accept:'text/html','accept-encoding':'identity'})
})
test('submit-linked marketing consent is distinct from an optional unchecked checkbox',()=>{
  assert.equal(requiresConsent('By clicking “Submit” you agree to marketing calls.'),true)
  assert.equal(requiresConsent('By providing a telephone number, you agree to SMS.'),true)
  assert.equal(requiresConsent('Dealer may send SMS.'),true)
  assert.equal(requiresConsent('By clicking this box, I agree to receive texts.'),false)
  assert.equal(requiresConsent('Click to request a price'),false)
  assert.equal(requiresConsent('By submitting you agree to receive marketing calls.',true),false)
  assert.equal(requiresConsent('By submitting you agree to our terms of use and to phone calls.',true),true)
})
before(async()=>{browser=await launchInquiryBrowser()})
after(async()=>{await browser?.close()})

test('sample checks stop at the form and never claim delivery or issue a write',async()=>{
  const {events,send}=fixture('modal',auto.website)
  const r=await inspectInquiry(auto.website,{browser,send,settleMs:60})
  assert.equal(r.code,'formFound',JSON.stringify(r))
  assert.ok(r.inventory && r.details && r.vehicle?.vin===vin)
  assert.equal(r.step,'form')
  assert.equal(r.status,'not_sent')
  assert.equal(r.confirmed,false)
  assert.equal(r.submitted,false)
  assert.ok(events.every(e=>e.method==='GET' && !e.body))
})

test('only narrowly scoped form setup data qualifies before filling',()=>{
  const valid=(path,body='',kind='fetch',type='application/json')=>
    formSetupRequest(new URL(path,auto.website),kind,type,Buffer.from(body))
  assert.equal(valid('/prepare'),true)
  assert.equal(valid('/api/forms/initialize','{"formId":"price","locale":"en-US"}'),true)
  assert.equal(valid('/forms/config','formId=vehicle','xhr','application/x-www-form-urlencoded'),true)
  for(const path of ['/sales','/orders/prepare','/account/initialize','/prepare?email=hello','/api/forms/send','/api/delete'])assert.equal(valid(path),false)
  for(const body of ['{"email":"a@b.com"}','{"formId":{"phone":"123"}}','[]','null','{"optin":true}','{"formId":"a@b"}','{','x'.repeat(4097)])assert.equal(valid('/prepare',body),false)
  assert.equal(valid('/prepare','','document'),false)
  assert.equal(valid('/prepare','abc','xhr','text/plain'),false)
})

for(const kind of ['prepare','prepareJSON','prepareSlow','prepareModal','prepareRace','prepareGuard','prepareRejected','prepareDenied','prepareRedirect']){
  test('independent form preparation / '+kind,async()=>{
    const {events,send}=fixture(kind,auto.website)
    const r=await performInquiry(auto,{browser,send,settleMs:40,receiptMs:1700})
    const denied=['prepareDenied','prepareRedirect'].includes(kind)
    const leads=events.filter(e=>e.method==='POST'&&e.path==='/sales')
    const setup=events.filter(e=>e.method==='POST'&&e.path!=='/sales')
    assert.equal(setup.length,1,JSON.stringify(r))
    if(kind==='prepareGuard')assert.equal(setup[0].path,'/initialize')
    assert.equal(r.formSetup?.requests,1)
    assert.equal(r.formSetup?.lastStatus,kind==='prepareDenied'?401:kind==='prepareRedirect'?307:200)
    assert.equal(leads.length,denied?0:1,JSON.stringify(r))
    assert.equal(r.submitted,!denied)
    assert.equal(r.confirmed,!denied && kind!=='prepareRejected',JSON.stringify(r))
    assert.equal(r.httpStatus,denied?undefined:kind==='prepareRejected'?401:200)
    assert(!JSON.stringify(setup).includes(testContact.email))
    if(denied)assert.equal(r.code,kind==='prepareDenied'?'access':'setupFailed')
  })
}

test('inspection never posts, even with an initialization script',async()=>{
  const {events,send}=fixture('prepareJSON',auto.website)
  const r=await inspectInquiry(auto.website,{browser,send,settleMs:60})
  assert.equal(r.code,'formFound')
  assert.equal(r.formSetup,undefined)
  assert.equal(r.submitted,false)
  assert.equal(events.some(e=>e.method==='POST'),false)
})

test('HTTP 401 after a form request is never counted or retried, even with success text',async()=>{
  const {events,send}=fixture('unauthorized',auto.website)
  const r=await performInquiry(auto,{browser,send,settleMs:40,receiptMs:1800})
  assert.equal(r.httpStatus,401)
  assert.equal(r.submitted,true)
  assert.equal(r.confirmed,false)
  assert.equal(r.code,'access')
  assert.equal(r.status,'unconfirmed')
  assert.equal(events.filter(e=>e.method==='POST').length,1)
})

test('explicit contact permission is scoped to an individual run and never checks consent boxes',async()=>{
  for(const kind of ['implied','consent']){
    const {events,send}=fixture(kind,auto.website)
    const r=await performInquiry(auto,{browser,send,settleMs:40,receiptMs:3200,allowContact:true})
    assert.equal(r.confirmed,kind==='implied')
    assert.equal(events.filter(e=>e.method==='POST').length,kind==='implied'?1:0)
  }
})

for(const kind of ['standard','modal','dynamic','labels','ajax','redirect','banner','privacy','silent','blocked','missing','captcha','prior','consent','implied','optin','used','rules','error','external']) {
  test('offline dealer form / '+kind,async()=>{
    const job={...auto,website:'https://'+kind+'.example.org/'}
    const {events,send}=fixture(kind,job.website)
    const r=await performInquiry(job,{browser,send,settleMs:60,receiptMs:kind==='silent'?1100:4800})
    const posts=events.filter(x=>x.method==='POST')
    const good=['standard','modal','dynamic','labels','ajax','redirect','banner','privacy'].includes(kind)
    const submitted=good||['silent','error'].includes(kind)
    assert.equal(r.confirmed,good,JSON.stringify([r,events.map(e=>e.path)]))
    assert.equal(r.submitted,submitted,JSON.stringify(r))
    if(['implied','consent','optin'].includes(kind))assert.equal(r.code,'consent')
    assert.equal(posts.length,submitted?1:0,JSON.stringify(r))
    if(submitted){
      assert.deepEqual(events.filter(e=>e.method==='GET').slice(0,4).map(x=>x.path),['/robots.txt','/','/our-lot','/new/car-'+vin])
      assert.equal(r.vehicle.vin,vin)
      const data=new URLSearchParams(posts[0].body)
      assert.equal(data.get(kind==='labels'?'c':'email'),testContact.email)
      assert.equal(data.get(kind==='labels'?'a':'FirstName'),testContact.first)
      assert.equal(data.get(kind==='labels'?'b':'last_name'),testContact.last)
      assert.equal(data.get(kind==='labels'?'d':'phone'),testContact.phone)
      if(kind!=='labels')assert.equal(data.get('zipCode'),'98121')
      assert.equal(r.status,good?'confirmed':'unconfirmed')
    }
  })
}
for(const kind of ['normal','wrong'])test('selected vehicle / '+kind,async()=>{
  const {events,send}=fixture(kind,price.website)
  const r=await performInquiry(price,{browser,send,settleMs:0,receiptMs:4500})
  assert.equal(r.confirmed,kind==='normal',JSON.stringify(r))
  assert.equal(events.filter(i=>i.method==='POST').length,kind==='normal'?1:0)
  if(kind==='normal') {
    const data=new URLSearchParams(events.find(i=>i.method==='POST').body)
    assert.equal(data.get('email'),price.contact.email)
    assert.match(data.get('comments'),new RegExp(vin))
    assert.ok(!JSON.stringify(r).includes(price.contact.email))
  } else assert.equal(r.code,'vehicle')
})

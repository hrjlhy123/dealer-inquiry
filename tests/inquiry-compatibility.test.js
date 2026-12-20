import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {launchInquiryBrowser,performInquiry,sameVehiclePage} from '../scripts/inquiry-engine.js'
import {inquiryUpdateNotice,matchesVehiclePrompt} from '../scripts/inquiry-form.js'

const vin='1FTFW3L53RKD71219'
const alternate='1FTFW3L53RKD79121'
const notice='By submitting this form, you agree to receive text updates regarding your inquiry or appointment. Message and data rates may apply. Message frequency varies. Reply HELP for help or STOP to opt out.*'
const contact='<input name="first_name" placeholder="First Name" required><input placeholder="Last Name" name="last_name" required><input type="email" name="email" required><input type="tel" name="phone" required><textarea name="comment"></textarea>'
const website='https://lot.example.org'
let browser
before(async()=>{browser=await launchInquiryBrowser()})
after(async()=>browser.close())
const response=html=>({status:200,headers:{'content-type':'text/html'},body:Buffer.from(html)})
async function run(platform,body,opts={}){
  const posts=[]
  const send=async({url,method,body:payload})=>{
    const path=new URL(url).pathname
    assert.equal(new URL(url).origin,website)
    if(method==='POST'){
      posts.push([path,new URLSearchParams(payload.toString())])
      return response('Your request has been received.')
    }
    if(path==='/robots.txt')return response('User-agent: *\nAllow: /')
    if(path==='/')return response('<meta name="generator" content="'+platform+'"><a href="/new-inventory/">New vehicles</a>')
    if(path==='/new-inventory/')return response('<a href="/vehicle/new-2026-Ford-'+vin+'">New 2026 Ford</a>')
    return response('<h1>New 2026 Ford</h1><div>VIN: '+vin+'</div>'+body)
  }
  const r=await performInquiry({website,mode:'auto',confirmed:true},{browser,send,settleMs:40,receiptMs:1500,...opts})
  return {r,posts}
}
test('a different VIN on a form stops entry even when year and model match',()=>{
  assert(matchesVehiclePrompt('VIN: '+vin,{vin}))
  assert(!matchesVehiclePrompt('VIN: '+alternate,{vin}))
})
const collection='By clicking "Submit", you consent to your personal information being collected by this Dealer in accordance with its privacy policy.'
test('only the price dialog may add a contact title to the same VIN path',()=>{
  const initial=website+'/2026/Ford/'+vin+'/'
  const url=initial+'?title=Unlock%20Price#contact'
  const matches=(current,priceDialog=true)=>sameVehiclePage(initial,current,{vin},{priceDialog})
  assert.ok(matches(url))
  assert.ok(!matches(url,false))
  assert.ok(!matches(url.replace('lot.','another.')))
  assert.ok(!matches(url.replace(vin,alternate)))
  assert.ok(!matches(url.replace('Price#','Price&vin='+alternate+'#')))
  assert.ok(!matches(url.replace('Unlock%20Price','Trade')))
  assert.ok(!matches(url.replace('#contact','#other')))
})
function dialog(copy=collection,title='Unlock Price'){
  return `<div class="NewVDP"><div class="modal-module--modal-wrap--example">
    <div>${title}</div><div class="contact-formCont">${contact}
    <select name="contact_preference"><option>Phone Call</option><option>Email</option></select>
    <p>${copy}</p><button class="contact-button">SUBMIT</button></div></div></div>
    <script>document.querySelector('.contact-button').onclick=async()=>{
      const data=new URLSearchParams([...document.querySelectorAll('input,textarea,select')].map(n=>[n.name,n.value]))
      const res=await fetch('/ask',{method:'POST',body:data})
      document.body.innerText=await res.text()
    }</script>`
}
test('a vehicle price dialog without a form sends the VIN and prefers email with permission',async()=>{
  const {r,posts}=await run('Example',dialog(),{allowContact:true})
  assert.equal(r.confirmed,true,JSON.stringify(r))
  assert.equal(posts.length,1)
  assert.equal(posts[0][1].get('contact_preference'),'Email')
  assert.ok(posts[0][1].get('comment').includes(vin))
})
test('a vehicle price dialog requires permission and stops on extra agreements',async()=>{
  for(const [copy,allowContact] of [[collection,false],['I agree to the terms. '+collection,true]]){
    const {r,posts}=await run('Example',dialog(copy),{allowContact})
    assert.equal(r.code,'consent')
    assert.equal(posts.length,0)
  }
})
test('a standalone phone mask preserves every digit and honors site errors',async()=>{
  const masked=dialog().replace('name="phone"',`name="phoneNumber" pattern="[0-9]{3}-[0-9]{2}-[0-9]{3}"
    oninput="this.value=this.value.replace(/\\D/g,'').replace(/(\\d{3})(\\d{3})(\\d{4})/,'($1) $2-$3')"`)
  const {posts,r}=await run('Example',masked,{allowContact:true})
  assert.equal(r.confirmed,true,JSON.stringify(r))
  assert.equal(posts[0][1].get('phoneNumber'),'(847) 654-3210')
  for(const attr of ['aria-invalid="true"','onblur="this.setCustomValidity(\'Check number\')"']){
    const blocked=await run('Example',masked.replace('type="tel"','type="tel" '+attr),{allowContact:true})
    assert.equal(blocked.r.code,'fields')
    assert.equal(blocked.posts.length,0)
  }
})
test('a test drive dialog with the same fields cannot send a price inquiry',async()=>{
  const {r,posts}=await run('Example',dialog(collection,'Schedule Test Drive'),{allowContact:true})
  assert.equal(r.code,'noForm')
  assert.equal(posts.length,0)
})
test('a spaced void link opens a vehicle question dialog without following other script links',async()=>{
  const body='<a href="javascript:doSomething()" onclick="document.body.replaceChildren()">Check Availability</a>'+
    '<a class="sub-header-btn" href="javascript: void(0);" onclick="document.querySelector(\'dialog\').showModal()">Ask A Question</a>'+
    '<dialog><form method="post" action="/ask">VIN: '+vin+' '+contact+'<button>Submit</button></form></dialog>'
  const {r,posts}=await run('Dealer Alchemist',body)
  assert.equal(r.confirmed,true,JSON.stringify(r))
  assert.deepEqual(posts.map(p=>p[0]),['/ask'])
  assert.ok(posts[0][1].get('comment').includes(vin))
})
test('a digits-only phone pattern and delayed validation on blur can finish before submission',async()=>{
  const body='<form method="post" action="/quote">'+
    '<input name="first_name" required><input type="email" name="email" required>'+
    '<input type="tel" name="phone" pattern="[0-9]{10}" required onblur="setTimeout(()=>document.querySelector(\'button\').disabled=false,300)">'+
    '<button disabled>Request price</button></form>'
  const {r,posts}=await run('DealerOn',body)
  assert.equal(r.confirmed,true,JSON.stringify(r))
  assert.equal(posts.length,1)
  assert.equal(posts[0][1].get('phone'),'8476543210')
})
test('a changing button label must retain the original node, destination and purpose',async()=>{
  for(const [change,expected] of [
    ['b.innerText="Submit"','received'],
    ['b.innerText="Schedule a test drive"','button'],
    ['b.outerHTML="<button>Submit</button>"','button'],
    ['b.form.action="/service"','unsafe']
  ]){
    const body='<form id="epriceForm" method="post" action="/quote">'+contact+
      '<button>Confirm Availability</button></form><script>document.querySelector("textarea").onblur=()=>{const b=document.querySelector("button");'+change+'}</script>'
    const {r,posts}=await run('DealerOn',body)
    assert.equal(r.code,expected,JSON.stringify(r))
    assert.deepEqual(posts.map(p=>p[0]),expected==='received'?['/quote']:[])
  }
})
test('a disabled form or changes to vehicle, consent, phone or destination on blur stop before dispatch',async()=>{
  for(const [script,code] of [
    ['', 'fields'],
    ['document.querySelector("button").disabled=false;document.querySelector("span").innerText="VIN: '+alternate+'"','vehicle'],
    ['document.querySelector("button").disabled=false;document.querySelector("input[type=checkbox]").checked=true','consent'],
    ['document.querySelector("button").disabled=false;document.querySelector("input[type=tel]").value="0000000000"','fields'],
    ['document.querySelector("button").disabled=false;document.forms[0].action="https://other.example.org/quote"','unsafe']
  ]){
    const body='<form method="post" action="/quote"><span></span><label><input type="checkbox" name="news">Marketing offers</label>'+
      contact+'<button disabled>Request price</button></form><script>document.querySelector("textarea").onblur=()=>{'+script+'}</script>'
    const {r,posts}=await run('DealerOn',body)
    assert.equal(r.code,code,JSON.stringify(r))
    assert.equal(posts.length,0)
  }
})
test('only the narrow independently authorized inquiry update notice can be checked',()=>{
  assert(inquiryUpdateNotice(notice))
  assert(!inquiryUpdateNotice(notice+' See the terms of sale.'))
  assert(!inquiryUpdateNotice(notice.replace('text updates','marketing texts')))
  assert(!inquiryUpdateNotice('Agree to all terms'))
})
test('Dealer Tower requires independent permission, leaves unrelated options unchecked',async()=>{
  const body='<form method="post" action="/contact">'+contact+
    '<label><input type="checkbox" name="agree" required>'+notice+'</label><label><input type="checkbox" name="news">Newsletter</label><button>Submit</button></form>'
  const blocked=await run('Dealer Tower',body,{allowContact:true})
  assert.equal(blocked.r.code,'consent')
  assert.equal(blocked.posts.length,0)
  const {r,posts}=await run('Dealer Tower',body,{allowContact:true,allowInquiryUpdates:true})
  assert(r.confirmed,JSON.stringify(r))
  assert.equal(posts.length,1)
  assert(posts[0][1].has('agree'))
  assert(!posts[0][1].has('news'))
})
test('DealerOn chooses the matching quote dialog over a price watch',async()=>{
  const body='<button class="ePriceBtn" onclick="document.body.replaceChildren()">Price Watch</button>'+
    '<a class="ePriceBtn" href="javascript: void(0);" onclick="document.querySelector(\'dialog\').showModal()">Request A Quote</a>'+
    '<dialog><form id="epriceForm" method="post" action="/quote">VIN: '+vin+contact+'<button>Get Quote</button></form></dialog>'
  const {r,posts}=await run('DealerOn',body)
  assert(r.confirmed,JSON.stringify(r))
  assert.deepEqual(posts.map(p=>p[0]),['/quote'])
})
test('a vehicle-specific Dealer Alchemist contact form needs an exact VIN, condition and permission',async()=>{
  const body='<section><div class="da-quick-form-title-container">Text Us</div><div><form class="gform_quick_form" method="post" action="/ask">'+
    '<input name="da_vin" type="hidden" value="'+vin+'"><input name="da_condition" type="hidden" value="New">'+
    '<input placeholder="Full Name" name="da_quick_form_name" required><input type="email" name="email"><input type="tel" name="phone"><button>Submit</button></form></div></section>'
  const {r,posts}=await run('Dealer Alchemist',body,{allowContact:true})
  assert(r.confirmed,JSON.stringify(r))
  assert.equal(posts.length,1)
  assert.equal(posts[0][1].get('da_vin'),vin)
  assert.equal(posts[0][1].get('da_quick_form_name'),'Test Lead')
  const denied=await run('Dealer Alchemist',body)
  assert.equal(denied.r.code,'consent')
  assert.equal(denied.posts.length,0)
  const other=await run('Dealer Alchemist',body.replace(vin,alternate),{allowContact:true})
  assert(!other.r.submitted)
  assert.equal(other.posts.length,0)
})

import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {launchInquiryBrowser,performInquiry} from '../scripts/inquiry-engine.js'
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

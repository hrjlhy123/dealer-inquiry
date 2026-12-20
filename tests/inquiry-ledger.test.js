import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {inquiryLedger} from '../scripts/inquiry-ledger.js'
import {performInquiry,inspectInquiry,launchInquiryBrowser} from '../scripts/inquiry-engine.js'

test('automatic inquiry is claimed once before dispatch even if the response is lost',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'dealer-attempt-'))
  const ledger=inquiryLedger(dir)
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const browser=await launchInquiryBrowser()
  t.after(()=>browser.close())
  const website='https://www.showroom.example.org/'
  const job={mode:'auto',website,confirmed:true}
  const vin='1FTFW3L53RKD71219'
  const response=body=>({body:Buffer.from(body),status:200,headers:{'content-type':'text/html'}})
  let posts=0,claimedOnSend=false
  const send=async({method,url})=>{
    if(method==='POST'){
      posts++
      claimedOnSend=inquiryLedger(dir).has(website)
      throw Error('connection lost')
    }
    const path=new URL(url).pathname
    if(path==='/robots.txt')return response('User-agent: *\nAllow: /')
    if(path==='/')return response('<a href="/new-inventory/">All new cars</a>')
    if(path==='/new-inventory/')return response('<a href="/new/2026-Ford-'+vin+'">New 2026 Ford</a>')
    return response('<h1>New 2026 Ford</h1>VIN: '+vin+'<form method="post" action="/request"><input name="firstname"><input type="email" name="email"><button>Request price</button></form>')
  }
  const opts={browser,send,ledger,settleMs:20,receiptMs:500}
  assert.equal((await inspectInquiry(website,opts)).code,'formFound')
  assert.equal(ledger.has(website),false)
  const failed=await performInquiry(job,opts)
  assert(failed.submitted && !failed.confirmed && claimedOnSend)
  const alias=website.replace('www.','')
  const duplicate=await performInquiry({...job,website:alias},{...opts,ledger:inquiryLedger(dir)})
  assert.equal(duplicate.code,'duplicate')
  assert.equal(inquiryLedger(dir).claim(alias),false)
  assert.equal(posts,1)
  assert.equal(readdirSync(dir).length,1)
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(dir,readdirSync(dir)[0]),'utf8'))),['claimedAt'])
})

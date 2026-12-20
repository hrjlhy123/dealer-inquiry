import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {launchInquiryBrowser} from '../scripts/inquiry-engine.js'
import {screen,submitSelected} from '../scripts/inquiry-batch.js'

let browser
before(async()=>{browser=await launchInquiryBrowser()})
after(async()=>browser.close())
const vin='1FTFW3L53RKD71219'
const website='https://dealer.example.org/'
const details='/vehicle/New/2026/Ford/F150/'+vin+'/'
const reply=(body,status=200,type='text/html')=>({status,headers:{'content-type':type},body:Buffer.from(body)})
function fixture(){
  const actions=[],attempts=new Set(),past={sites:new Set(),vins:new Set()}
  const config={status:200,body:'Thank you for your request.',action:'/submit',title:'Confirm Availability'}
  const ledger={has:key=>attempts.has(key),claim:key=>{
    if(attempts.has(key))return false
    attempts.add(key)
    return true
  }}
  const send=async({url,method,salesRequest})=>{
    const path=new URL(url).pathname
    if(method==='POST'){
      actions.push([path,salesRequest])
      return reply(config.body,config.status)
    }
    if(path==='/robots.txt')return reply('User-agent: *\nAllow: /')
    if(path==='/')return reply('<footer>Website by Dealer Alchemist</footer><a href="/new-vehicles/">New vehicles</a>')
    if(path==='/new-vehicles/'){
      if(new URL(url).search)return reply('This is a filter',404)
      return reply('<a href="?yearRange=2026:2026">New 2026 Ford</a><a href="/sitemap.xml">Site map</a>')
    }
    if(path==='/sitemap.xml')return reply('<urlset><url><loc>'+website.slice(0,-1)+details+'</loc></url></urlset>',200,'text/xml')
    if(path===details)return reply('<h1>New 2026 Ford F150</h1> VIN: '+vin+
      '<form method="post" action="'+config.action+'"><h2>'+config.title+'</h2>'+
      '<input name="first"><input name="last"><input name="email" type="email"><input name="phone" type="tel"><button>Submit</button></form>')
    return reply('Not found',404)
  }
  const options={past,ledger,send,browser,settleMs:0,receiptMs:650}
  return {config,options,actions,attempts}
}

test('two offline profile checks then one verified sale, with no repeat',async()=>{
  const {actions,options,attempts}=fixture()
  const {selected,rows,pairs}=await screen([website,website],options)
  assert.equal(selected.length,1,JSON.stringify(rows))
  assert.equal(rows[1].reason,'duplicate')
  assert.equal(rows[0].checks.length,2)
  assert.equal(selected[0].inventorySource,'linked vehicle sitemap')
  assert.equal(attempts.size,0)
  assert.deepEqual(actions,[])
  await assert.rejects(submitSelected(pairs,options),/permission/)
  const live={...options,authorized:true}
  await assert.rejects(submitSelected([[selected[0],selected[0]]],live),/Invalid selection/)
  const [receipt]=await submitSelected(pairs,live)
  assert.equal(receipt.confirmed,true,JSON.stringify(receipt))
  assert.equal(receipt.receiptText,'Thank you for your request')
  const [repeat]=await submitSelected(pairs,live)
  assert.equal(repeat.code,'duplicate')
  assert.deepEqual(actions,[['/submit',true]])
})

test('a changed action after preflight blocks the click',async()=>{
  const {config,actions,options,attempts}=fixture()
  const {pairs}=await screen([website],options)
  config.action='/other'
  const [r]=await submitSelected(pairs,{...options,authorized:true})
  assert.equal(r.code,'planChanged')
  assert.deepEqual(actions,[])
  assert.equal(attempts.size,0)
})

test('even a 200 with no receipt consumes the only dispatch',async()=>{
  const {config,actions,options,attempts}=fixture()
  const {pairs}=await screen([website],options)
  config.body='Inventory'
  const [r]=await submitSelected(pairs,{...options,authorized:true})
  assert.equal(r.submitted,true)
  assert.equal(r.confirmed,false)
  assert.equal(r.code,'noReceipt')
  assert.equal(attempts.size,1)
  assert.equal(actions.length,1)
})

test('historical dealers and invalid URLs are skipped and a denial stops inspection',async()=>{
  const {options}=fixture()
  options.past.sites.add('dealer.example.org')
  const inspected=[]
  const {rows,selected}=await screen([website,'localhost','https://other.example.org'],{...options,
    inspect:async site=>{
      inspected.push(site)
      return {mode:'inspect',code:'access',confirmed:false,submitted:false}
    }})
  assert.equal(selected.length,0)
  assert.deepEqual(inspected,['https://other.example.org/'])
  assert.deepEqual(rows.map(row=>row.reason),['duplicate','invalid','access'])
})

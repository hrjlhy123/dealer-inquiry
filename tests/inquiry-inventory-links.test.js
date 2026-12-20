import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {extractPage} from '../worker/extract.js'
import {launchInquiryBrowser,performInquiry} from '../scripts/inquiry-engine.js'

const origin='https://inventory.example.org'
const vin='1FTFW3L53RKD71219'
const detail='/inventory/new-2026-ford-'+vin
const sticker='/window-sticker?vin='+vin
const card='<article><h3>New 2026 Ford</h3><a href="'+sticker+'">Window Sticker</a>'+
  '<a href="'+detail+'">View details</a></article>'
function listings(body){
  const page={body,url:origin+'/inventory?condition=new',checked:1}
  return extractPage(page,{anyNew:true,make:'',model:'',year:'',trim:''},'inventory').items
}

test('a dealer hostname without a scheme is never nested under an inventory path',()=>{
  const body='<a href="inventory.example.org'+detail+'">New 2026 Ford</a>'
  assert.deepEqual(listings(body).map(item=>item.details),[origin+detail])
  assert.deepEqual(listings(body.replace('inventory.example.org','other.example.org')),[])
})

test('a sticker or history report with the same VIN cannot displace a vehicle page',()=>{
  assert.deepEqual(listings(card).map(r=>r.details),[origin+detail])
  const docs='<a href="'+sticker+'">View details</a>'+
    '<a href="/doc?vin='+vin+'" aria-label="View vehicle history report">Open</a>'+
    '<a href="/show?view=windowSticker&amp;vin='+vin+'">More</a>'+
    '<a href="/file/'+vin+'">Download brochure</a>'
  assert.deepEqual(listings(docs),[])
  const real=detail+'?utm_source=carfax'
  const body='<article data-vin="'+vin+'" data-permalink="'+sticker+'">'+docs+
    '<a href="/new-2026-ford-1FTFW3L53RKD71010">Related vehicle</a>'+
    '<a href="'+real+'">New 2026 Ford <span>Free CARFAX report</span></a></article>'
  assert.deepEqual(listings(body).map(r=>[r.details,r.vin]),[[origin+real,vin]])
})

let browser
before(async()=>{browser=await launchInquiryBrowser()})
after(async()=>{await browser?.close()})
const first='/inventory?model=Escape&condition=new&utm_campaign=one'
const second='/inventory?model=F150&condition=new'
const third='/inventory?condition=new&model=Bronco'
const routes=[first,'/inventory?condition=new&model=Escape',
  '/inventory/?condition=new&model=Escape&utm_campaign=two',second,third,
  '/inventory?condition=new&model=Ranger']
const reply=(html,status=200)=>({status,headers:{'content-type':'text/html; charset=utf-8'},body:Buffer.from(html)})
async function run(inventory){
  const visits=[],sales=[]
  const send=async({url,method})=>{
    const u=new URL(url),route=u.pathname+u.search
    if(u.origin!==origin)throw Error('Unexpected origin')
    if(method==='POST'){
      sales.push(route)
      return reply('Your inquiry has been received.')
    }
    visits.push(route)
    if(route==='/robots.txt')return reply('User-agent: *\nAllow: /')
    if(route==='/')return reply(routes.map(path=>'<a href="'+path.replaceAll('&','&amp;')+'">New inventory</a>').join(''))
    if(routes.includes(route))return inventory(route)
    if(route===detail)return reply('<h1>New 2026 Ford</h1>VIN: '+vin+
      '<form method="post" action="/ask"><input name="FirstName" required>'+
      '<input type="email" name="email" required><button>Request price</button></form>')
    return reply('Not found',404)
  }
  const result=await performInquiry({mode:'auto',website:origin,confirmed:true},{browser,send,settleMs:0,receiptMs:1000})
  return {visits,sales,result}
}

test('filter values matter but parameter order and tracking tags do not consume extra inventory slots',async()=>{
  const {visits,sales,result}=await run(route=>reply(route===second?card:'No results'))
  assert.equal(result.confirmed,true,JSON.stringify(result))
  assert.deepEqual([...new Set(visits)],['/robots.txt','/',first,second,detail])
  assert.deepEqual(sales,['/ask'])
})

test('an empty inventory search stops after three distinct filters',async()=>{
  const {visits,sales,result}=await run(()=>reply('No results'))
  assert.equal(result.code,'noVehicle')
  assert.deepEqual([...new Set(visits)],['/robots.txt','/',first,second,third])
  assert.deepEqual(sales,[])
})

test('a denied inventory page ends the run before the next filter',async()=>{
  const {visits,sales,result}=await run(()=>reply('Denied',403))
  assert.equal(result.code,'access')
  assert.deepEqual(visits,['/robots.txt','/',first])
  assert.deepEqual(sales,[])
})

test('an empty vehicle page permits one more new listing before any contact entry',async()=>{
  const alternate='1FTFW3L53RKD71010'
  const vehicles=[alternate,vin].map(v=>origin+'/vehicle/New/2026/Ford/F150/'+v+'/')
  const sales=[],details=[]
  const send=async({url,method,salesRequest})=>{
    const path=new URL(url).pathname
    if(method==='POST'){
      sales.push([path,salesRequest])
      return reply('We’ve received your inquiry.')
    }
    if(path==='/robots.txt')return reply('User-agent: *\nAllow: /')
    if(path==='/')return reply('<footer>Website by Dealer Alchemist</footer><a href="/new-vehicles/">New inventory</a>')
    if(path==='/new-vehicles/')return reply('<a href="/sitemap.xml">Site map</a>')
    if(path==='/sitemap.xml')return {...reply('<urlset>'+vehicles.map(v=>'<url><loc>'+v+'</loc></url>').join('')+'</urlset>'),headers:{'content-type':'application/xml'}}
    if(!vehicles.includes(url))return reply('404',404)
    details.push(url)
    return reply('<h1>New 2026 Ford F150</h1>VIN: '+path.split('/').at(-2)+
      (details.length===1?'':'<form action="/quote" method="post"><input name="FirstName"><input name="email" type="email"><button>Request price</button></form>'))
  }
  const result=await performInquiry({mode:'auto',website:origin,confirmed:true},{browser,send,settleMs:0,receiptMs:1000})
  assert.equal(result.confirmed,true,JSON.stringify(result))
  assert.deepEqual(result.skippedListings,[{vin,reason:'noForm'}])
  assert.equal(result.vehicle.vin,alternate)
  assert.deepEqual(sales,[['/quote',true]])
})

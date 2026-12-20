import test from 'node:test'
import assert from 'node:assert/strict'
import {extractPage} from '../worker/extract.js'
import {withWidgetLinks} from '../scripts/inquiry-widgets.js'

const base='https://www.lot.example.org/'
const vin='1FTFW3L53RKD71219'
const other='1FTFW3L53RKD77777'
const di='/inventory/new-2026-ford-f-150-'+vin+'/'
const ddc='/new/Ford/2026-Ford-F150-791bb6d8.htm'
const template=state=>'<script>DDC.WS.state["ws-inv-listing"]["inventory1"] = '+JSON.stringify(state)+';</script>'
const json=data=>'<script type="application/ld+json">'+JSON.stringify(data)+'</script>'
function parse(body,kind,platform){
  const url=kind==='home'?base:base+'inventory/'
  const doc=extractPage({body,url},{anyNew:true,make:'',model:''},kind)
  return withWidgetLinks(doc,body,url,kind,platform)
}

test('Dealer.com reads a published new inventory alias without evaluating page scripts',()=>{
  const page=template({sitemap:{
    INVENTORY_LISTING_DEFAULT_AUTO_NEW:'/new-inventory/index.htm',
    INVENTORY_LISTING_DEFAULT_AUTO_USED:'/used-inventory/index.htm'
  }})+'<script>DDC.WS.state["other"]["1"] = runUnknownCode();</script>'
  const doc=parse(page,'home','Dealer.com')
  assert.deepEqual(doc.choices,[base+'new-inventory/index.htm'])
  assert.deepEqual(parse(page,'home','Dealer Inspire').choices,[])
  assert.deepEqual(parse(page,'home','').choices,[])
})

test('Dealer.com inventory snapshots retain vehicle identity and availability exclusions',()=>{
  const page=template({inventory:{vehicles:[
    {title:'New 2026 Ford F150',detailPageUrl:ddc,vin},
    {title:'New 2026 Ford F150',detailPageUrl:ddc.replace('791bb','777bb'),vin:other,status:'In transit'},
    {title:'New 2026 Ford F150',detailPageUrl:'https://third.example.org'+ddc},
    {title:'2026 Ford F150',detailPageUrl:'/used/Ford/2026-Ford.htm'}
  ]}})
  const {items}=parse(page,'inventory','Dealer.com')
  assert.equal(items.length,2)
  assert.equal(items[0].details,new URL(ddc,base).href)
  assert.equal(items[0].vin,vin)
  assert.equal(items[0].newEvidence,true)
  assert.equal(items[1].negative,true)
})

test('Dealer Inspire follows a button destination and an ItemList containing a VDP reference',()=>{
  const page='<button data-href="/new-vehicles/">Browse new vehicles</button>'
  assert.deepEqual(parse(page,'home','Dealer Inspire').choices,[base+'new-vehicles/'])
  const inventory=json({'@graph':[{'@type':'ItemList',itemListElement:[
    {'@type':'ListItem',item:di},{'@type':'ListItem',item:di},
    {'@type':'ListItem',item:'/inventory/used-2026-other-'+other+'/'}
  ]}]})
  const {items}=parse(inventory,'inventory','Dealer Inspire')
  assert.equal(items.length,1)
  assert.equal(items[0].details,new URL(di,base).href)
  assert.equal(items[0].vin,vin)
  assert.equal(items[0].negative,false)
})

test('Dealer Inspire rejects mismatched VINs and preserves sold flags across sources',()=>{
  const link='<a href="'+di+'">New 2026 Ford F150</a>'
  for(const data of [{vin:other},{sold:true},{condition:'Certified'},{available:false},{status:'OutOfStock'}]){
    const {items}=parse(link+json({vehicles:[{vehicleUrl:di,...data}]}),'inventory','Dealer Inspire')
    assert.equal(items.length,1)
    assert.equal(items[0].negative,true)
  }
  const withWarning='<button data-detail-url="'+di+'">Sold</button>'
  assert.equal(parse(withWarning,'inventory','Dealer Inspire').items[0].negative,true)
  const unavailable=json({itemListElement:[{item:di,status:'No longer available'}]})
  assert.equal(parse(unavailable,'inventory','Dealer Inspire').items[0].negative,true)
})

test('widgets ignore malformed data, unrelated destinations, subdomains and unsafe actions',()=>{
  const page=json({'@graph':{}})+'<script type="application/json">{broken}</script>'+
    ['javascript:void(0)','https://ads.www.lot.example.org'+di,'https://other.example.org'+di,
      '/api/inventory'+di,di+'?action=delete',di+'#finance','/inventory/new-2026-no-vin/']
    .map(raw=>'<button data-vehicle-url="'+raw+'">See details</button>').join('')
  assert.deepEqual(parse(page,'inventory','Dealer Inspire').items,[])
  const home=template({sitemap:{INVENTORY_LISTING_DEFAULT_AUTO_NEW:'https://other.example.org/new-inventory/index.htm'}})
  assert.deepEqual(parse(home,'home','Dealer.com').choices,[])
  const doc={choices:[],items:[]}
  assert.equal(withWidgetLinks(doc,home,base,'detail','Dealer.com'),doc)
  assert.equal(withWidgetLinks(doc,home,base,'home','DealerOn'),doc)
})

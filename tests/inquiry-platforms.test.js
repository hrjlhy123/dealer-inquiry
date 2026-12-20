import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {performInquiry,launchInquiryBrowser} from '../scripts/inquiry-engine.js'
import {publicFormModule} from '../scripts/inquiry-network.js'
import {matchesVehiclePrompt} from '../scripts/inquiry-form.js'
import {identifyPlatform,publishedVehicles} from '../scripts/inquiry-platforms.js'

const origin='https://www.shop.example.org'
const vin='1FTFW3L53RKD71219'
const catalog=[
  ['Fox Dealer','/inventory/new/','/inventory/New-2026-Ford-'+vin,'btn-leadForm-toggle','Ask about this 2026 Ford','Click for Best Price!'],
  ['DealerOn','/searchnew.aspx','/new-City-2026-Ford-'+vin,'ePriceBtn','Request A Quote','Get Quote'],
  ['Dealer Alchemist','/new-vehicles/','/vehicle/New/2026/Ford/F150/'+vin+'/','da-quick-form-title-container','Confirm availability','Request price'],
  ['Dealer Tower','/new-vehicles/','/vehicle/new-2026-Ford-'+vin,'sticky-cta-btn','Check availability','Submit'],
  ['Dealer.com','/new-inventory/index.htm','/new/Ford/2026-Ford-f150-uuid.htm','ddc-btn','Request More Info','Send inquiry'],
  ['Dealer Inspire','/new-vehicles/','/inventory/new-2026-Ford-'+vin,'di-modal-trigger','Get Your Price','Request price'],
  ['Overfuel','/new-inventory','/vehicle-details/new-2026-ford-'+vin,'btn-primary','Check availability','Continue']
]
const response=(body,status=200,headers={})=>({status,headers:{'content-type':'text/html; charset=utf-8',...headers},body:Buffer.from(body)})
test('a related car in a vehicle-specific prompt stops the inquiry',()=>{
  const selected={title:'New 2026 Chevrolet Trailblazer LS'}
  assert.equal(matchesVehiclePrompt('Ask a question about the 2024 GMC Terrain Denali and we will respond.',selected),false)
  assert.equal(matchesVehiclePrompt('Check the availability of the 2026 Chevrolet Trax LT and we will respond.',selected),false)
  assert.equal(matchesVehiclePrompt('Confirm the availability of the 2026 Chevrolet Trailblazer LS and we will respond.',selected),true)
  assert.equal(matchesVehiclePrompt('Enter your contact details.',selected),true)
})
let browser
before(async()=>{browser=await launchInquiryBrowser()})
after(async()=>{await browser?.close()})

for(const [platform,inventory,detail,opener,label,action] of catalog){
  test(platform+' selects a new VDP and submits only its inquiry in an offline site',async()=>{
    const sales=[],visited=[]
    const send=async({url,method,body})=>{
      const u=new URL(url),path=u.pathname
      visited.push(path)
      if(path==='/robots.txt')return response('User-agent: *\nAllow: /')
      if(u.hostname==='shop.example.org')return response('',301,{location:origin+'/'})
      assert.equal(u.origin,origin)
      if(method==='POST'){
        sales.push({path,data:body.toString()})
        return response('Your inquiry has been received.')
      }
      if(path==='/')return response('<meta name="generator" content="'+platform+'"><a href="/new-inventory/filtered">New vehicles</a><a href="'+inventory+'">All new inventory</a>')
      if(path===inventory){
        if(platform==='Dealer Alchemist')return response('<div>{{msrp}}</div><a href="/sitemap.xml">Site map</a>')
        if(platform==='Dealer Inspire')return response('<div data-href="'+detail+'">New 2026 Ford</div>')
        return response('<a href="/used/2026-1FTFW3L53RKD71010">Used Ford</a><a href="'+detail+'">New 2026 Ford</a>')
      }
      if(path.endsWith('.xml')){
        const links=path==='/sitemap.xml'?['/vehicle-sitemap.xml']:['/vehicle/Used/2026/Ford/'+vin,detail]
        return response('<urlset>'+links.map(x=>'<url><loc>'+origin+x+'</loc></url>').join('')+'</urlset>',200,{'content-type':'text/xml'})
      }
      if(path===detail) {
        const id=platform==='Overfuel'?'form_UnlockPrice':platform==='DealerOn'?'epriceForm':'vehicle-inquiry'
        const launcher=platform==='Dealer Alchemist'?
          '<a href="javascript: void(0);" class="buy-btn" onclick="document.querySelector(\'dialog\').showModal()">'+label+'</a>':
          '<button type="button" class="'+opener+'" onclick="document.querySelector(\'dialog\').showModal()">'+label+'</button>'
        return response('<h1>New 2026 Ford</h1>VIN: '+vin+'<svg><title>rss</title></svg>'+
          '<button onclick="document.body.replaceChildren()">Price drop</button><button>Schedule Test Drive</button>'+
          launcher+
          '<dialog><form id="'+id+'" method="post" action="/inquiry"><input name="lead_f_name__'+vin+'" required>'+
          '<input name="lead_l_name__'+vin+'" required><input type="email" name="email" required><textarea name="comment"></textarea>'+
          '<button>'+action+'</button></form></dialog>')
      }
      return response('Unavailable',404)
    }
    const r=await performInquiry({mode:'auto',website:'https://shop.example.org/',confirmed:true},{send,browser,settleMs:30,receiptMs:1500})
    assert.equal(r.confirmed,true,JSON.stringify(r))
    assert.equal(r.platform,platform)
    assert.equal(r.vehicle.title,'New 2026 Ford')
    assert.equal(r.inventory,origin+inventory)
    assert.equal(r.details,origin+detail)
    assert(!visited.some(p=>p.includes('used')||p.includes('filtered')))
    assert.equal(sales.length,1)
    assert.equal(sales[0].path,'/inquiry')
    assert.match(sales[0].data,/test\+inquiry/)
  })
}
test('provider config reads never grant a general API or data submission permission',()=>{
  const url='https://api.overfuel.com/api/1.0/dealers/123/crm/forms/module/ConfirmAvailability'
  assert(publicFormModule(url,'Overfuel'))
  assert(publicFormModule(url.replace('ConfirmAvailability','AskQuestion'),'Overfuel'))
  assert(!publicFormModule(url,'DealerOn'))
  for(const target of [url+'?name=x',url+'/send',url.replace('api.','bad.'),url.replace('ConfirmAvailability','Finance')])assert(!publicFormModule(target,'Overfuel'))
  assert.equal(identifyPlatform('<script src="https://www.dealer.com/tracking.js"></script>'),null)
})
test('external sitemaps, non-vehicle pages and listings without a VIN do not qualify',async()=>{
  const calls=[]
  const urls=await publishedVehicles('<a href="https://other.example.org/sitemap.xml">Site map</a><a href="/sitemap.xml">Map</a>',origin,async url=>{
    calls.push(url)
    return '<urlset><url><loc>'+origin+'/vehicle/New/2026/Ford/</loc></url><url><loc>'+origin+'/service/'+vin+'</loc></url></urlset>'
  })
  assert.deepEqual(calls,[origin+'/sitemap.xml'])
  assert.deepEqual(urls,[])
})
test('a first-party VDP redirect keeps the session, skips an offer and submits a quote only once',async()=>{
  let submitted=0,redirects=0
  const send=async({url,method,headers})=>{
    const path=new URL(url).pathname
    if(path==='/robots.txt')return response('User-agent: *\nAllow: /')
    if(path==='/')return response('<meta name="generator" content="Fox Dealer"><a href="/inventory/new/">New cars</a>')
    if(path==='/inventory/new/')return response('<a href="/inventory/New-2026-Ford-'+vin+'">New 2026 Ford</a>')
    if(method==='POST'){
      submitted++
      assert.equal(path,'/ask')
      return response('Thank you for your inquiry.')
    }
    if(!headers.cookie?.includes('selected=1')){
      redirects++
      return response('',302,{'set-cookie':'selected=1; Path=/; HttpOnly; Secure',location:url})
    }
    const inputs='<input name="FirstName" required><input type="email" name="email" required><textarea name="message"></textarea>'
    return response('<h1>New 2026 Ford</h1> VIN: '+vin+
      '<form action="/offer" method="POST">'+inputs+'<button>Make us an offer!</button></form>'+
      '<form aria-hidden="true" action="/inactive" method="POST">'+inputs+'<button>Get Quote</button></form>'+
      '<div class="form-wrapper"><form method="POST" action="/ask">'+inputs+'<button>Get Quote</button></form></div>')
  }
  const result=await performInquiry({mode:'auto',website:origin,confirmed:true},{browser,send,settleMs:20,receiptMs:1000})
  assert.equal(result.confirmed,true,JSON.stringify(result))
  assert.equal(redirects,1)
  assert.equal(submitted,1)
})

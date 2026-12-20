import {Parser,parseDocument,DomUtils} from 'htmlparser2'
import {publicLink} from '../worker/transport.js'
import {vinPattern} from './inquiry-input.js'
import {orderAlchemistVehicles} from './inquiry-alchemist.js'

const credits=new Map([['dealer.com','Dealer.com'],['dealerinspire.com','Dealer Inspire'],['dealeron.com','DealerOn'],
  ['dealeralchemist.com','Dealer Alchemist'],['dealertower.com','Dealer Tower'],['foxdealer.com','Fox Dealer'],['overfuel.com','Overfuel']])
const normalize=name=>name.toLowerCase().replace(/\s/g,'')
const names=new Map([...credits.values()].map(n=>[normalize(n),n]))
const creditLine=/(?:website(?:s)? by|powered by|copyright[^\n]{0,35}?by)\s+(Dealer\.com|Dealer\s*(?:Inspire|Alchemist|Tower|On)|Fox\s*Dealer|Overfuel)\b/i

// Read public website credits. A shared inventory path, a mention in an ad,
// a tracking script or a dealer name is insufficient evidence.
export function identifyPlatform(html){
  const matches=new Map(),stack=[]
  let link
  const add=(platform,reason)=>{if(platform)matches.set(platform,reason)}
  const parser=new Parser({
    onopentag(tag,attrs){
      const credit=tag==='footer'||attrs.role==='contentinfo'||
        /footer|copyright|site-?credit|website-?by/i.test([attrs.id,attrs.class].join(' '))
      const parent=stack.at(-1)
      stack.push({credit:credit||parent?.credit,hidden:parent?.hidden||['script','style','template','noscript'].includes(tag)})
      if(stack.at(-1).hidden)return
      if(tag==='meta'&&attrs.name?.toLowerCase()==='generator'){
        const title=attrs.content?.trim().toLowerCase()
        for(const name of credits.values())if(title===name.toLowerCase())add(name,'generator')
      }
      if(tag==='a'){
        link=null
        try{
          const url=new URL(attrs.href,'https://placeholder.invalid/')
          const host=url.hostname.replace(/^www\./,'')
          if(credits.has(host)&&['https:','http:'].includes(url.protocol))
            link={host,text:[attrs.title,attrs['aria-label']].join(' '),footer:stack.at(-1).credit}
        }catch{}
      }
      if(tag==='img'&&link)link.text+=' '+(attrs.alt||'')
    },
    ontext(text){
      if(stack.at(-1)?.hidden)return
      if(link)link.text+=text
      if(stack.at(-1)?.credit){
        const m=text.match(creditLine)
        if(m)add(names.get(normalize(m[1])),'footer text')
      }
    },
    onclosetag(tag){
      if(tag==='a'&&link){
        const label=normalize(link.text),brand=normalize(credits.get(link.host))
        if(link.footer || label===brand || label===link.host || creditLine.test(link.text))
          add(credits.get(link.host),'credit link to '+link.host)
        link=null
      }
      stack.pop()
    }
  })
  parser.end(html)
  if(matches.size!==1)return null
  const [[platform,evidence]]=matches
  return {platform,evidence}
}

// These patterns rank links the dealer actually publishes. None is a
// URL template. Unknown sites stay on the platform-independent parser.
export const profiles={
  'Fox Dealer':{
    inventory:/^\/inventory\/new\/?$/i, detail:/\/inventory\/new-/i,
    forms:'.leadForm--container__form-group form,.form-wrapper form',
    opener:'.btn-leadForm-toggle',
    prefer:/best price|check availability|ask about this/i
  },
  'Overfuel':{
    inventory:/^\/new-inventory\/?$/i,detail:/\/(?:vehicle-details|inventory)\/new-/i,
    forms:'.cy-test-slideout,.modal-slide .modal-body',
    opener:'button.btn-primary,button.btn-outline-primary',
    prefer:/^(?:confirm|check) availability$/i
  },
  'Dealer Alchemist':{
    inventory:/^\/new-vehicles\/?$/i,detail:/\/(?:vehicle|inventory|new-vehicles)\/new[-/]/i,
    forms:'.gform_quick_form,.da-quick-form form',
    opener:'.da-quick-form-title-container,.dv-cta-button,a.buy-btn,a.tool-btn',
    prefer:/confirm availability|request (?:a )?quote/i
  },
  'DealerOn':{
    inventory:/^\/searchnew\.aspx$/i,detail:/\/new-[^/]+-20\d\d-/i,
    forms:'#epriceForm,#confirmAvailabilityForm',
    opener:'.ePriceBtn,.confirmAvailabilityBtn',
    prefer:/^(?:request (?:a )?quote|get (?:a )?quote|get eprice)$/i
  },
  'Dealer Tower':{
    inventory:/^\/(?:new-vehicles|new-inventory)\/?$/i,detail:/\/vehicle\/new-/i,
    forms:'.vdp-contact-form,[role=dialog] form',
    opener:'.sticky-cta-btn,.vdp-pricing-row button',
    prefer:/check availability|ask a question/i
  },
  'Dealer.com':{
    inventory:/^\/new-inventory\/(?:index\.htm)?$/i,detail:/\/new\/[^/]+\/[^/]+\.htm/i,
    forms:'[data-widget-name*="lead"] form,.ddc-form,.contact-form',
    opener:'[data-widget-name*="eprice"] button,.eprice,.ddc-btn',
    prefer:/e-?price|request (?:more )?info/i
  },
  'Dealer Inspire':{
    inventory:/^\/new-vehicles\/?$/i,detail:/\/inventory\/new-/i,
    forms:'.gform_wrapper form,.di-form,[data-form-type="vehicle"]',
    opener:'.di-modal-trigger,.vehicle-cta,.get-eprice',
    prefer:/get (?:your |our )?(?:price|eprice)|check availability/i
  }
}
export function rankInventoryLinks(choices,platform) {
  const score=href=>{
    const u=new URL(href)
    return (profiles[platform]?.inventory.test(u.pathname)?4:0)+(u.search?0:1)
  }
  return [...new Set(choices)].sort((a,b)=>score(b)-score(a))
}

// Some Alchemist inventory pages contain only template placeholders. The
// public footer links to an XML index with a separate vehicle URL list.
export async function publishedVehicles(body,base,read) {
  const document=parseDocument(body)
  const link=DomUtils.getElementsByTagName('a',document).map(a=>publicLink(a.attribs.href,base))
    .find(url=>url && /\/(?:sitemap|sitemap_index)\.xml$/i.test(new URL(url).pathname))
  if(!link)return []
  async function locations(url) {
    const xml=await read(url)
    if(!xml||!/<(?:sitemapindex|urlset)\b/i.test(xml))return []
    const tree=parseDocument(xml,{xmlMode:true})
    return DomUtils.getElementsByTagName('loc',tree,true,10000)
      .map(el=>publicLink(DomUtils.textContent(el).trim(),base)).filter(Boolean)
  }
  let list=await locations(link)
  const vehicles=list.find(u=>/\/(?:vehicle|inventory|vdp)[\w-]*\.xml$/i.test(new URL(u).pathname))
  if(vehicles)list=await locations(vehicles)
  const items=[]
  for(const details of list){
    const {pathname,origin}=new URL(details)
    if(origin!==new URL(base).origin||!/^\/(?:inventory|vehicle)\/new[-/]20[1-3]\d[-/]/i.test(pathname))continue
    const vin=pathname.match(vinPattern)?.[0]
    if(!vin||/\b(?:used|certified|pre-owned|sold|reserved|in-transit)\b/i.test(pathname))continue
    items.push({details,vin:vin.toUpperCase(),newEvidence:true,trusted:true})
  }
  return orderAlchemistVehicles(items).slice(0,10)
}


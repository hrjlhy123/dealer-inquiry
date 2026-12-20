import { parseDocument, DomUtils } from 'htmlparser2'
import { publicLink } from './transport.js'

const clean = value=>typeof value==='string'||typeof value==='number' ? String(value).replace(/\s+/g,' ').trim() : ''
const label = v=>clean(v?.name||v)
const norm = v=>clean(v).toLowerCase().replace(/[^a-z0-9]/g,'')
const words = s=>clean(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const decode = value=>{try{return decodeURIComponent(value.replaceAll('+',' '))}catch{return value}}
const yearIn = s=>clean(s).match(/\b20[1-3]\d\b/)?.[0]||''
const vinIn = s=>clean(s).toUpperCase().match(/(?:^|[^0-9A-Z])([A-HJ-NPR-Z0-9]{13}\d{4})(?![A-Z0-9])/)?.[1]||''
const used = /\b(?:used|pre[ -]?owned|certified|cpo|occasion|refurbished)\b/i
const unavailable = /\b(?:sold(?: out)?|sale pending|out of stock|not available|unavailable|in transit|in build phase|coming soon|reserved|preorder|on order)\b/i
const isNew = s=>/\bnew\b|searchnew|newinventory|newcondition|newvehicles/i.test(words(s))
const isNegative = s=>used.test(words(s)) || /usedcondition|searchused|usedinventory|certifiedpreowned|outofstock|soldout|instoreonlysold|discontinued|preorder|intransit/.test(norm(s))
const contains = (s,v)=>(' '+words(s)+' ').includes(' '+words(v)+' ')
const same = (a,b)=>norm(a)===norm(b)
const toArray = x=>Array.isArray(x)?x:x?[x]:[]
const excluded = /^(script|style|svg|noscript|template|iframe|nav|footer|header)$/i

// Match separated model tokens, with allowance for CR-V, CRV and F-150.
// A model supplied as a field is more reliable than words in a listing headline.
function modelIn(s, model) {
  const tokens=words(s).split(' '), wanted=norm(model)
  for(let i=0;i<tokens.length;i++){
    let current=''
    for (let j=i;j<tokens.length && current.length<wanted.length;j++) {
      current+=tokens[j]
      if (current!==wanted) continue
      const following=tokens[j+1]
      if ((wanted==='corolla' && following==='cross') || (wanted==='bronco' && following==='sport')
        || (wanted==='f150' && following==='lightning') || (wanted==='prius' && following==='prime')
        || (wanted==='grandcherokee' && following==='l') || following==='hybrid'
        || (['highlander','cherokee'].includes(wanted) && tokens[i-1]==='grand')) continue
      return true
    }
  }
  return false
}

function amount(n) {
  const value=Number(clean(n).replace(/[$,\s]/g,''))
  return Number.isFinite(value) && value>=1000 && value<10_000_000 ? value : null
}
const cash=String.raw`\$\s*(\d{1,3}(?:,\d{3})+|\d{4,7})(?:\.\d{2})?(?![\d,]|\.\d|\s*(?:\/\s*(?:mo|month)|per month|a month|monthly))`
const plainPrice=new RegExp('(?:^|\\s)Price\\s*:\\s*'+cash,'i')
const types=[
  'final price|vehicle selling price|total price|out.the.door price|sale price|selling price',
  'advertised price|internet price|online price|our price|dealer price|your price|special price|best price|e.price|cash price',
  'MSRP(?: w/ packages| with packages)?|TSRP|suggested retail price|manufacturer.s suggested retail price'
].map(type=>[new RegExp('(?:^|[^a-z])(?:'+type+')\\s*[:*]?\\s*'+cash,'i'),new RegExp(cash+'\\s*(?:'+type+')\\b','i')])

export function prices(text) {
  const s=clean(text)
  function lookup(index) {
    const before=types[index][0].exec(s)
    // Some cards put both labels AFTER their values, e.g.
    // "$61,482 FINAL PRICE $4,263 SAVINGS". The second amount isn't a price.
    if(before && (index===2 || !/^\s*(?:total\s+)?(?:savings|discount|rebate|off\b|cash back)/i.test(s.slice(before.index+before[0].length)))) return amount(before[1])
    const after=types[index][1].exec(s)
    if(!after) return null
    // Avoid treating the amount after an MSRP label as the next heading's price.
    if(index!==2 && /(?:msrp|tsrp|suggested retail price|discount|savings|rebate)\s*[:*]?\s*$/i.test(s.slice(0,after.index))) return null
    return amount(after[1])
  }
  const msrp=lookup(2)
  const hidden=/\b(?:call|contact us|ask|inquire|request|unlock)\s+(?:us\s+)?(?:for\s+)?(?:a\s+|our\s+|your\s+|the\s+)?(?:best\s+|sale\s+)?(?:price|pricing)\b/i.test(s)
  const primary=lookup(0)||lookup(1)
  const simple=plainPrice.exec(s)
  return {price:primary||(!hidden&&!msrp?amount(simple?.[1]):null),msrp,hidden}
}

const pagePattern = /inventory|searchnew|new[-_/ ](?:cars?|vehicles?|inventory|models?|autos?)|new[-_/ ]?srp|showroom|\/new(?:\/|$)|type=new|condition=new|\/search\/new/i
const badLink = /(?:javascript:|mailto:|tel:)|\.(?:jpg|jpeg|png|pdf|webp|css|js)(?:[?#]|$)|(?:sign-?out|logout|delete|unsubscribe|checkout|credit.apply|\/wp-admin|\/wp-json|\/api\/)/i
const wrongSection = /\b(?:service|parts|specials?|offers?|lease|finance|credit|research|brochure|compare|trade|about|accessories|coupon|rental|commercial)\b/i
// Vehicle documents often include the same VIN as the listing itself.
// Inspect paths separately so a referral like ?utm_source=carfax stays valid.
const vehicleDocument = /\b(?:(?:window ?)?sticker|monroney|brochures?|carfax|auto ?check|vehicle ?history(?: ?report)?|history ?report|inspection ?report)\b/
function navigable(raw,base) {
  // Some structured listings omit the scheme from the full dealer URL.
  // A bare hostname otherwise becomes a child path under the inventory page.
  const host=clean(raw).match(/^((?:[a-z0-9-]+\.)+[a-z]{2,})\//i)?.[1]
  if(host){
    const key=h=>h.toLowerCase().replace(/^www\./,'')
    if(key(host)!==key(new URL(base).hostname))return ''
    raw='https://'+clean(raw)
  }
  const href=publicLink(raw,base)
  if(!href || badLink.test(href))return ''
  const {pathname,hash,searchParams}=new URL(href)
  if(vehicleDocument.test(words(decode(pathname+hash))))return ''
  for(const [key,value] of searchParams){
    if(/^(?:action|view|type|doc|document)$/i.test(key)&&vehicleDocument.test(words(value)))return ''
  }
  return href
}
function anchorLink(el,base,cap){
  const attr=el.attribs
  const text=readable(el,cap)
  const title=text||clean(attr['aria-label']||attr.title)
  // A whole-card anchor can mention a report after its vehicle title.
  const isDocument=[text,attr['aria-label'],attr.title].some(label=>{
    const subject=words(label).replace(/^(?:(?:view|download|show|print|open|get|see|the|a|free|your) )+/,'')
    return subject.search(vehicleDocument)===0
  })
  return {url:isDocument?'':navigable(attr.href,base),title}
}
function rankInventory(link, q) {
  const {url,title}=link
  const u=new URL(url), path=decode(u.pathname+u.search), both=path+' '+title
  if(vinIn(path) || isNegative(both) || wrongSection.test(words(both)) || !isNew(both)) return 0
  if (/\b20[1-3]\d\b/.test(words(path)) && !pagePattern.test(path)) return 0
  if (!pagePattern.test(path) && !/\b(?:browse|view|all|shop|search|new vehicles|new cars|inventory)\b/.test(words(title))) return 0
  const exact=!!q.model && modelIn(both,q.model)
  const params=[...u.searchParams]
  const filter=params.find(([k])=>/^(?:model|series|modelandtrim|modelname|models\[\])$/i.test(k))
  if(!q.anyNew && filter && !modelIn(filter[1],q.model)) return 0
  if(!q.anyNew && !exact && /\/inventory\/new[-_][^/]+/.test(path)) return 0
  let score=exact?100:15
  if(filter && exact) score+=15
  if(q.anyNew && filter) score-=8
  if (pagePattern.test(path)) score+=10
  if (/all new|shop new|search new|new inventory|new vehicles/i.test(title)) score+=7
  if (q.trim && contains(both,q.trim)) score+=5
  if (!u.search) score+=4
  if (/\b(?:body|fuel|color|bodystyle|intcmp|utm_source)=/i.test(u.search)) score-=8
  return score
}

function readable(node,cap=4500) {
  const chunks=[], stack=[node]
  let n=0
  while(stack.length && n<cap) {
    const item=stack.pop()
    if(item.type==='text') {
      const s=clean(item.data)
      if(s) { chunks.push(s.slice(0,cap-n)); n+=s.length }
    } else if(item.children && !excluded.test(item.name) && !('hidden' in (item.attribs||{})) && !/display:\s*none/i.test(item.attribs?.style||'')) {
      if(/in-transit-banner/.test(item.attribs?.class||'') && !/is-intransit/i.test(item.parent?.attribs?.class||'')) continue
      for(let i=item.children.length-1;i>=0;i--) stack.push(item.children[i])
    }
  }
  return chunks.join(' ')
}
function structured(root) {
  const objects=[]
  const stack=[]
  for(const e of DomUtils.getElementsByTagName('script',root,true,450)) {
    if (!/^(?:application\/(?:ld\+)?json)/i.test(e.attribs.type||'')) continue
    const raw=e.children[0]?.data
    if(!raw || raw.length>2100000) continue
    try { stack.push(JSON.parse(raw.trim().replace(/^<!--|-->$/g,''))) } catch {}
  }
  let budget=18000
  while(stack.length && --budget>0) {
    const obj=stack.pop()
    if(!obj || typeof obj!=='object') continue
    if(!Array.isArray(obj)) {
      const type=toArray(obj['@type']).join(' ')
      if(/(?:AutoDealer|AutomotiveBusiness|CarDealer|LocalBusiness|^Organization$)/i.test(type)) {
        if(obj.address || obj.telephone) objects.push({dealer:obj})
      } else if (/(?:^|[ /])(?:Vehicle|Car|Product|IndividualProduct|MotorizedBicycle|ListItem)\b/i.test(type)
        || obj.vehicleIdentificationNumber || ((obj.vin || obj.VIN) && (obj.model||obj.make))) {
        objects.push(obj)
      }
    }
    const children=Object.values(obj)
    for(let i=children.length-1;i>=0 && stack.length<18000;i--) if(children[i] && typeof children[i]==='object') stack.push(children[i])
  }
  return objects
}

function findQuote(links,base,carVin='') {
  let best='',rank=0,contact=''
  for(const l of links) {
    const u=new URL(l.url)
    const vin=vinIn(l.url)
    if(carVin && vin && carVin!==vin) continue
    const suffix=words(decode(u.pathname+u.hash)), caption=words(l.title)
    if(/service|trade|finance|parts|credit|sell your|insurance/.test(caption+' '+suffix)) continue
    if(l.url===base || /^#(?:!|contactnavmenu)?$/i.test(u.hash)) continue
    let n=0
    if(/eprice|get price|request price|price quote|get a quote|check availability|request a quote|ask a question|inquir|confirm availability|contact sales/.test(caption+' '+suffix)) n=7
    if(/contact|quote|availability|eprice/.test(words(u.hash))) n=9
    if(!vin && /(?:^|\/)contact(?:-?us)?(?:\.\w+)?\/?$/i.test(u.pathname)) {
      if(!contact && !u.hash && !u.search) contact=l.url
      if(!n) n=2
    }
    if(!n && /(?:^|\/)(?:get-a-quote|quote|request-info)(?:[./]|$)/i.test(u.pathname)) n=3
    if(n && vin && vin===carVin) n+=10
    if(n>rank) {best=l.url;rank=n}
  }
  return {url:best,specific:rank>2,contact}
}

function asStructured(obj) {
  const seller=toArray(obj.offers)[0]||{}
  const spec=toArray(seller.priceSpecification)[0]||{}
  const usd=!seller.priceCurrency || seller.priceCurrency==='USD'
  const sellingPrice=usd ? amount(obj.salePrice||obj.internetPrice||seller.salePrice):null
  const price=sellingPrice || (usd ? amount(seller.price||spec.price||obj.price):null)
  return {
    title:label(obj.name||obj.title||obj.heading),make:label(obj.make||obj.brand||obj.manufacturer),
    year:yearIn(obj.vehicleModelDate||obj.modelYear||obj.year),model:label(obj.model),
    trim:label(obj.trim||obj.vehicleConfiguration||obj.trimName),color:label(obj.color||obj.exteriorColor),
    vin:vinIn(obj.vehicleIdentificationNumber||obj.vin||obj.VIN||obj.productID||obj.identifier),
    stock:label(obj.sku||obj.stockNumber||obj.stock),condition:label(obj.itemCondition||obj.condition||seller.itemCondition||obj.inventoryType),
    status:label(seller.availability||obj.availability||obj.vehicleStatus),
    href:label(obj.url||seller.url||obj.vdpUrl||obj.detailUrl||obj.link),
    price,advertised:!!sellingPrice,msrp:amount(obj.msrp),quote:label(obj.inquiryUrl||obj.quoteUrl),
    type:toArray(obj['@type']).join(' ')
  }
}

function parentCard(el) {
  for(let p=el,i=0;p && p.name && i<9;p=p.parent,i++) {
    const a=p.attribs||{}
    if(a['data-vin']||a['data-carbox-index']||a['data-vehicle-vin']||a['data-stocknumber']||p.name==='article'
      || /(?:^|\s)(?:vehicle[-_ ]?(?:card|item|listing|row|result)|carbox-wrap|inventory[-_ ]?(?:item|listing)|result-card|srp-vehicle|vehicle|srp-item|vcard)(?:\s|$)/i.test(a.class||'')) return p
  }
  return null
}
function cardFields(card,url) {
  const a=card.attribs
  const get=key=>clean(a['data-'+key]||a['data-carbox-'+key]||a['data-vehicle-'+key])
  const text=readable(card)
  const title=DomUtils.findOne(e=>/^(?:h[1-5])$/.test(e.name),card.children)
  const pricing=prices(text)
  const links=DomUtils.getElementsByTagName('a',card.children,true,60)
    .map(el=>anchorLink(el,url,110)).filter(link=>link.url)
  const cardVin=vinIn(get('vin'))||vinIn(get('index'))
  const listings=links.filter(l=>{
    const linkedVin=vinIn(l.url)
    return !cardVin||!linkedVin||linkedVin===cardVin
  })
  const href=navigable(get('permalink')||get('vdp-url')||get('url')||get('href'),url)
    || listings.find(l=>vinIn(l.url) && !/trade=true|inquir|quote|credit/i.test(l.url))?.url
    || listings.find(l=>/detail|\/vehicle\/|\/new[-/]|\/vdp/i.test(l.url+' '+l.title))?.url
    || listings.find(l=>yearIn(l.title) && !isNegative(l.title))?.url
  const vin=cardVin||vinIn(href||text)
  const quote=findQuote(links,href||url,vin)
  return {href,title:get('title')||(title?readable(title,180):'')||text.slice(0,170),vin,make:get('make'),model:get('model'),
    year:get('year'),trim:get('trim'),stock:get('stock')||get('stocknumber'),color:get('color')||get('exterior-color'),
    condition:get('condition')||get('type')||a.class||'',status:get('status')+' '+text.slice(0,260),
    price:pricing.price||amount(get('sale-price')||get('price')),msrp:pricing.msrp||amount(get('msrp')),hidden:pricing.hidden,
    advertised:!!(pricing.price||amount(get('sale-price'))),
    quote:quote.specific?quote.url:'',card:true}
}

function foundTrim(name,model,trim) {
  if (trim && trim.length<55) return trim
  const s=words(name), after=s.split(' '+words(model)+' ').at(-1)
  const suffix=after===s && s.startsWith(words(model)+' ') ? s.slice(words(model).length+1) : after
  if (suffix===s) return ''
  const value=suffix.replace(/^(?:fwd|awd|4wd|2wd|rwd) /,'').match(/^(xse|xle|le|se|ltd|limited|touring|ex l|lx|ex|stx|xl|xlt|lariat|sport|premium|platinum|nightshade|sel|lt|ltz|denali|sr5|trd pro|trd sport|hybrid)\b/)?.[1]
  return value?.toUpperCase()||''
}

function record(raw,page,query,inventory,detail) {
  const href=navigable(raw.href || (detail?page.url:''),page.url)
  if(!href || (!detail && href===page.url)) return null
  const link=new URL(href)
  const path=decode(link.pathname+link.search)
  const vin=raw.vin||vinIn(path)
  const title=raw.title||''
  const condition=raw.condition||''
  const status=raw.status||''
  const newEvidence=isNew(condition)||isNew(path)||isNew(title)
  const negative=isNegative(condition)||isNegative(path)||used.test(title)||isNegative(status)||unavailable.test(words(status))
  const year=yearIn(raw.year)||yearIn(title)||yearIn(words(path))
  if(!vin && !raw.stock && /\/(?:models?|years?|makes?|trims?)-[^/]+\/|\/(?:searchnew|searchused)\.aspx/i.test(path)) return null
  if(!vin && (!year || !(raw.card || raw.model || /(?:new|inventory|vehicle|vdp|detail|auto|car)/i.test(path)))) return null
  if(!newEvidence && !inventory && !detail) return null
  if(query.anyNew) return {details:href,vin,year,stock:raw.stock||'',title,newEvidence,negative,
    matches:!negative,explicit:!!raw.model,trusted:!!(raw.model||raw.card||raw.type)}
  const model=raw.model?same(raw.model,query.model):modelIn(title||path,query.model)
  const make=raw.make?same(raw.make,query.make):modelIn(title+' '+path,query.make)
  const trim=foundTrim(title,query.model,raw.trim)
  const matches=make && model && (!query.year || query.year===year) &&
    (!query.trim || (trim?same(trim,query.trim):contains(title,query.trim)))
  const msrp=raw.msrp||null
  return {details:href,year,vin,stock:raw.stock||'',make:query.make,model:query.model,
    trim:trim||(matches?query.trim:''),color:raw.color||'',price:raw.price||null,msrp,
    quote:navigable(raw.quote,page.url),hidden:raw.hidden||false,advertised:!!raw.advertised,negative,matches,observed:page.checked,
    trusted:!!(raw.model || raw.card || raw.type),explicit:!!(raw.make && raw.model)}
}

function mergeRows(items) {
  const indexed=new Map()
  for(const item of items) {
    const key=item.vin||item.details
    const old=indexed.get(key)
    if(!old) {indexed.set(key,item);continue}
    // Preserve a structured model conflict or a visible sold/in-transit warning.
    const preferred=old.explicit&&!item.explicit ? old : item
    const combined={...old}
    for(const field of ['year','stock','trim','color','quote','msrp','price']) {
      if(item[field] && (field!=='price' || item.advertised || !old.advertised)) combined[field]=item[field]
    }
    combined.details=old.trusted?old.details:item.details
    combined.negative=old.negative||item.negative
    combined.hidden=old.hidden||item.hidden
    combined.advertised=old.advertised||item.advertised
    combined.matches=preferred.matches||(!item.explicit&&!old.explicit&&old.matches)
    combined.explicit=old.explicit||item.explicit
    combined.trusted=item.trusted||old.trusted
    indexed.set(key,combined)
  }
  return [...indexed.values()]
}

export function extractPage(page,q,kind='home') {
  const detail=kind==='detail', inventory=kind==='inventory'
  const root=parseDocument(page.body,{decodeEntities:true}).children
  const raw=[],links=[],cards=new Set()
  let dealer=null, dealerRank=-1, title='', priceText='', name=''
  for(const obj of structured(root)) {
    if(obj.dealer) {
      const store=obj.dealer
      // Nested departments may also identify as AutoDealer in JSON-LD.
      const named=clean(store.name) && !/^(sales|parts|service|body shop)( department)?$/i.test(clean(store.name))
      const rank=(named?8:0)+(store.address?4:0)+(/AutoDealer|CarDealer/i.test(store['@type'])?2:0)+(store.telephone?1:0)
      if(rank>dealerRank) {dealer=store;dealerRank=rank}
      continue
    }
    raw.push(asStructured(obj))
  }
  const elems=DomUtils.findAll(()=>true,root)
  for (const node of elems) {
    const a=node.attribs
    if(node.name==='meta' && a.property==='og:site_name') name=clean(a.content)
    if(node.name==='title' && node.parent?.name!=='svg' && !title) title=readable(node,180)
    if(detail && node.name==='h1') {
      const heading=readable(node,200)
      if(heading&&(!yearIn(title)||yearIn(heading))) title=heading
    }
    if(detail && /^(?:main|body)$/.test(node.name) && !priceText) priceText=' '
    if(detail && /^(?:div|span|li|p|dd|td|strong|section|ul)$/.test(node.name)
       && /price|pricing|offers?|msrp/i.test(a.class||'') && !/modal|similar|recommended|calculator/i.test(a.class||'') && priceText.length<7000) {
      const text=readable(node,420)
      if (text.length<415 && /\$|call for price/i.test(text)) priceText+=' | '+text
    }
    if(detail) continue
    if(a['data-carbox-index'] && a['data-permalink'] || a['data-vin'] || a['data-vehicle-vin'] || a['data-vdp-url'] ||
       (inventory && (a['data-permalink']||a['data-href']) && vinIn(a['data-permalink']||a['data-href']))) cards.add(node)
  }
  for(const el of elems) {
    if(el.name!=='a' && !(el.name==='link' && el.attribs.rel==='next')) continue
    const attr=el.attribs
    const {url,title:text}=anchorLink(el,page.url,155)
    if(!url || url===page.url) continue
    links.push({url,title:text,rel:attr.rel})
    if (detail) continue
    const path=decode(url)
    if (!vinIn(path) && !(yearIn(words(path))&&isNew(path)) && !(inventory && yearIn(text)) && !/details?|vehicle|inventory|\/vdp\//i.test(path+' '+text)) continue
    const card=parentCard(el)
    if(card) cards.add(card)
    else if (vinIn(path) || (yearIn(words(path)) && isNew(path) && !isNegative(path) && /detail|vdp|view vehicle/i.test(text))) {
      const recognizable=(q.anyNew&&yearIn(text))||modelIn(text,q.model)||modelIn(text,q.make)
      raw.push({href:url,title:recognizable?text:'',vin:vinIn(path)})
    } else if(inventory && q.anyNew && yearIn(text) && yearIn(words(path)) && isNew(path) && !isNegative(path+' '+text)){
      raw.push({href:url,title:text})
    }
  }
  if (!detail) for (const card of [...cards].slice(0,300)) raw.push(cardFields(card,page.url))
  const items=mergeRows(raw.map(r=>record(r,page,q,inventory,detail)).filter(Boolean))
  const choices=links.filter(l=>!l.url.includes('#')).map(l=>({...l,score:rankInventory(l,q)}))
    .filter(l=>l.score>0).sort((a,b)=>b.score-a.score)
  const next=links.find(l=>l.rel==='next' || /^(?:next(?: page)?|›|»|next [›»])$/i.test(l.title))
  const quote=findQuote(links,page.url,vinIn(page.url))
  const addr=dealer?.address || {}
  const siteName=clean(dealer?.name||name).slice(0,90)
  const phone=clean(dealer?.telephone).replace(/\D/g,'').replace(/^1(?=\d{10}$)/,'')
  const info={dealer:siteName,city:clean(addr.addressLocality),region:clean(addr.addressRegion),zip:clean(addr.postalCode).slice(0,5),phone:phone.length===10?'+1'+phone:''}
  if(detail && !priceText.trim()) {
    const main=elems.find(e=>e.name==='main')||elems.find(e=>e.name==='body')
    if(main) priceText=readable(main,3600)
  }
  const rejected=detail && (/\b(?:used|pre-owned|sold|unavailable|not found|404|access denied)\b/i.test(title) && !/new (?:and|&) used/i.test(title))
  return {items,info,rejected,choices:[...new Set(choices.map(l=>l.url))],next:next?.url||'',
    prices:prices(priceText),quote,title,empty:/\b(?:no (?:matching )?(?:results|vehicles|listings) (?:were )?found|0 vehicles found)\b/i.test(page.body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''))}
}

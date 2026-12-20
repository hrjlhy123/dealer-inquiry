import {parseDocument,DomUtils} from 'htmlparser2'
import {publicLink} from '../worker/transport.js'
import {vinPattern} from './inquiry-input.js'

const yearPattern=/\b20[1-3]\d\b/
const negative=/\b(?:used|pre ?owned|certified|cpo|sold|soldout|reserved|unavailable|not available|no longer available|in ?transit|in build phase|out ?of ?stock|pending|on order|coming soon|pre ?order|discontinued|usedcondition)\b/i
const words=s=>String(s||'').replace(/[^a-z0-9]+/gi,' ').trim()
const host=url=>new URL(url).hostname.replace(/^www\./,'')
function siteLink(raw,base){
  const link=publicLink(raw,base)
  if(!link||host(link)!==host(base)||link===base)return ''
  const u=new URL(link)
  if(u.hash||/%(?:2f|5c)/i.test(u.pathname))return ''
  let text
  try{text=words(decodeURIComponent(u.pathname+u.search))}catch{return ''}
  if(negative.test(text)||/\b(?:finance|credit|trade|checkout|payment|test drive|login|delete|unsubscribe|logout|redirect|api|wp admin|wp json)\b/i.test(text))return ''
  return link
}
function json(source){
  try{return JSON.parse(source)}catch{return null}
}
function* states(root,ddc){
  for(const el of DomUtils.getElementsByTagName('script',root,true,400)){
    const text=el.children[0]?.data
    if(!text||text.length>2_100_000||el.attribs.src)continue
    if(ddc&&text.includes('DDC.WS.state')){
      // The server writes one widget assignment per line. Decode the
      // literal only. No page script or expression is evaluated here.
      for(const line of text.split('\n')){
        const match=/^\s*DDC\.WS\.state(?:\[['"][\w.-]+['"]\]){2}\s*=\s*(\{.*\})\s*;?\s*$/.exec(line)
        if(match)yield json(match[1])
      }
    }else if(/^application\/(?:ld\+)?json$/i.test(el.attribs.type||'')){
      const data=json(text)
      yield* (Array.isArray(data)?data:Array.isArray(data?.['@graph'])?data['@graph']:[data])
    }
  }
}

// Only supplement previously identified dealer sites. Inputs are snapshots
// of pages that passed the normal navigation and access checks.
export function withWidgetLinks(doc,body,base,kind,platform){
  const ddc=platform==='Dealer.com'
  if((!ddc&&platform!=='Dealer Inspire')||!['home','inventory'].includes(kind))return doc
  const root=parseDocument(body)
  const choices=new Set(doc.choices.filter(u=>siteLink(u,base)))
  const rows=doc.items.filter(row=>siteLink(row.details,base)).map(row=>({...row}))
  const links=new Map(),vins=new Map()
  for(const item of rows){
    links.set(item.details,item)
    if(item.vin)vins.set(item.vin.toUpperCase(),item)
  }
  function inventory(raw){
    const url=siteLink(raw,base)
    if(!url)return
    const pattern=ddc?/^\/new-inventory\/?(?:index\.htm)?$/i:/^\/new-vehicles\/?$/i
    if(pattern.test(new URL(url).pathname))choices.add(url)
  }
  function vehicle(data,envelope){
    if(!data)return
    const raw=typeof data==='string'?data:(data.vdpUrl||data.detailPageUrl||data.vehicleUrl||data.permalink||data.url||data['@id'])
    const details=siteLink(raw,base)
    if(!details)return
    const path=new URL(details).pathname
    const pattern=ddc?/^\/new\/[^/]+\/20[1-3]\d[-+][^/]+\.html?$/i:/^\/inventory\/new-20[1-3]\d-[^/]+\/?$/i
    if(!pattern.test(path))return
    const urlVIN=path.match(vinPattern)?.[0].toUpperCase()
    const stated=String(data.vin||data.vehicleIdentificationNumber||'').toUpperCase().trim()
    const vin=stated||urlVIN||''
    const year=path.match(yearPattern)?.[0]
    if(!year||(!vin&&!ddc))return
    const title=String(data.title||data.name||'').trim().slice(0,180)
    const blocked=source=>{
      const tags=[source.condition,source.itemCondition,source.inventoryType,source.status,source.availability,source.offers?.availability]
      return tags.some(v=>negative.test(words(v)))||source.sold===true||source.inTransit===true||source.available===false
    }
    const conflict=!!stated&&(stated.length!==17||!vinPattern.test(stated)||!!urlVIN&&urlVIN!==stated)
    const unavailable=conflict||negative.test(words(title))||blocked(data)||!!envelope&&blocked(envelope)
    const existing=links.get(details)||vins.get(vin)
    if(existing){
      if(unavailable||(vin&&existing.vin&&existing.vin.toUpperCase()!==vin)){
        existing.negative=true
        existing.matches=false
      }
      return
    }
    if(rows.length>=500||(!vin&&!title))return
    const item={details,title,year,vin,stock:'',newEvidence:true,trusted:true,negative:unavailable,matches:!unavailable}
    rows.push(item)
    links.set(details,item)
    if(vin)vins.set(vin,item)
  }
  for(const data of states(root,ddc)){
    if(!data||typeof data!=='object')continue
    if(kind==='home'){
      inventory(ddc?data.sitemap?.INVENTORY_LISTING_DEFAULT_AUTO_NEW:data.newInventoryUrl)
      continue
    }
    for(const list of [data.vehicles,data.inventory,data.inventory?.vehicles,data.widgetData?.vehicles,data.itemListElement]){
      if(!Array.isArray(list))continue
      for(const row of list.slice(0,500))row?.item?vehicle(row.item,row):vehicle(row)
    }
  }
  for(const el of DomUtils.findAll(n=>!!(n.attribs['data-href']||n.attribs['data-url']||n.attribs['data-vehicle-url']||n.attribs['data-detail-url']),root.children).slice(0,500)){
    const a=el.attribs
    if('disabled' in a||'hidden' in a||a['aria-hidden']==='true'||/display:\s*none/i.test(a.style||''))continue
    const url=a['data-vehicle-url']||a['data-detail-url']||a['data-href']||a['data-url']
    const text=DomUtils.textContent(el).trim().slice(0,300)
    if(kind==='home'){
      if(!negative.test(words(text)))inventory(url)
    }else vehicle({url,vin:a['data-vin'],title:a['data-title']||a['aria-label']||text,condition:a['data-condition'],status:[a['data-status'],text].join(' ')})
  }
  return {...doc,choices:[...choices],items:rows}
}

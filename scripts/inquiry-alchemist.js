import {vinPattern} from './inquiry-input.js'

// Newest additions to a dealer's feed can be future allocations. Try the
// other end of the current model year first and vary models on fallback.
// Feed position never establishes availability. The VDP must still pass.
export function orderAlchemistVehicles(items,currentYear=new Date().getUTCFullYear()){
  const years=new Map()
  for(const item of [...items].reverse()){
    const path=new URL(item.details).pathname
    const match=path.match(/^\/(?:vehicle|inventory)\/new[-/](20\d\d)[-/]([^/]+)\/([^/]+)\//i)
    const year=Number(match?.[1]||path.match(/\/new[-/](20\d\d)[-/]/i)?.[1]||0)
    const key=match?match[2].toLowerCase()+'/'+match[3].toLowerCase():item.vin
    if(!years.has(year))years.set(year,new Map())
    const models=years.get(year)
    if(!models.has(key))models.set(key,[])
    models.get(key).push(item)
  }
  const output=[]
  const priority=y=>Math.abs(y-currentYear)*2+Number(y>currentYear)
  for(const [,models] of [...years].sort(([a],[b])=>priority(a)-priority(b))){
    let pending=Array.from(models.values())
    for(let i=0;pending.length;i++){
      for(const group of pending)output.push(group[i])
      pending=pending.filter(group=>group.length>i+1)
    }
  }
  return output
}

// A product accessory may contribute another H1 after the primary vehicle
// heading. Prefer the structured title only when the VDP URL, VIN and
// rendered vehicle text agree. Preserve any previous rejection.
export function alchemistDetail(doc){
  const path=new URL(doc.url).pathname
  const vin=path.match(vinPattern)?.[0]?.toUpperCase()
  const row=vin&&doc.items.find(v=>v.vin===vin)
  const text=doc.text.replace(/\s+/g,' ').trim()
  const label=row?.title?.replace(/\s+/g,' ').trim()||''
  const heading=label?text.toLowerCase().indexOf(label.toLowerCase()):-1
  const title=heading>=0 && /^new 20\d\d\b/i.test(label) && text.toUpperCase().includes(vin)?label:doc.title
  const summary=text.slice(Math.max(0,heading),Math.max(0,heading)+800).split(/\bVehicle Summary\b/i)[0]
  const pending=/\b(?:sale pending|pending sale|in build phase|in transit|out of stock|on order|pre[- ]?order|reserved|sold(?: out)?|coming soon|no longer available)\b/i
  return {...doc,title,rejected:!!(doc.rejected||row?.negative||pending.test(summary))}
}

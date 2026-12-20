// Fox Dealer keeps payment, pricing and lead panels side by side, including
// inputs outside the visible strip. Only use the site's own panel controls.
const triggers='button.btn-leadForm-toggle,a.btn-leadForm-toggle,[role=button].btn-leadForm-toggle'
const panel='.cta-module__leadForm-wrap.cta-module__panel--is-active'

async function launcher(page) {
  const controls=page.locator(triggers)
  const rows=await controls.evaluateAll(nodes=>{
    const vin=location.pathname.match(/\b[A-HJ-NPR-Z0-9]{13}\d{4}\b/i)?.[0]?.toUpperCase()
    const norm=str=>str.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
    const title=norm(document.querySelector('h1')?.innerText||document.title)
    return nodes.flatMap((el,index)=>{
      if(el.form || el.disabled || el.closest('form,[role=form],[hidden],[inert],[aria-hidden=true],[aria-disabled=true],footer,nav'))return []
      if(el.closest('[class*="related" i],[class*="similar" i],[class*="recommended" i],[class*="vehicle-card" i],[class*="carousel" i]'))return []
      if(el.hasAttribute('href')&&!/^(?:#[\w-]*|javascript:\s*void\(0\);?)?$/i.test(el.getAttribute('href')))return []
      const owner=el.closest('[data-vin],[data-vehicle-vin]')?.dataset
      const target=(owner?.vin||owner?.vehicleVin||'').toUpperCase()
      if(target&&target!==vin)return []
      const label=(el.innerText||el.textContent||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')
      if(!label || label.length>85 || /offer|drive|trade|credit|pay|financ|service|chat|consent|order|lease|submit|send/i.test(label))return []
      const model=label.match(/^ask about this (?:new )?(20[1-3]\d .+?)[!?]?$/i)
      if(model&&!(' '+title+' ').includes(' '+norm(model[1])+' '))return []
      let score=0
      if(/^(?:check|confirm)(?: vehicle)? availability[!?]?$/i.test(label))score=4
      else if(model||/^(?:(?:click|ask) for |get |request |see )?(?:our |your |a )?(?:best |internet |e-?)?(?:price|quote)[!?]?$/i.test(label))score=3
      else if(/^(?:ask us anything|ask a question|request more information)[!?]?$/i.test(label))score=2
      if(!score)return []
      if(el.closest('.cta-module__ctas-wrap,.vdpPricing'))score+=5
      const r=el.getBoundingClientRect()
      const visible=el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && r.width>1 && r.height>1 && r.left<innerWidth && r.right>0
      return [{index,score,visible}]
    })
  })
  const best=rows.filter(r=>r.visible).sort((a,b)=>b.score-a.score)[0]
  return {control:best?await controls.nth(best.index).elementHandle({timeout:650}).catch(()=>null):null,responsive:rows.length>0}
}

// Selecting the visible availability topic does not submit the inquiry.
// Never click an offer or a test drive, even if it occupies the same panel.
async function chooseAvailability(page,wait) {
  const topic=page.locator(panel+' label.radio-lead__label').filter({hasText:/^\s*Check Availability\s*$/i})
  if(wait)await topic.first().waitFor({state:'visible',timeout:1500}).catch(()=>{})
  if(await topic.count()!==1 || !await topic.isVisible())return false
  const eligible=await topic.evaluate(el=>{
    const radio=el.control
    return radio?.type==='radio' && radio.name==='radio-lead-comment' && radio.classList.contains('radio-check-avail') && !radio.checked && !radio.disabled
  })
  return eligible && topic.click({timeout:2000}).then(()=>true,()=>false)
}

export async function openFoxInquiry(page) {
  if(await page.locator(panel+':visible').count())return chooseAvailability(page,false)
  if(!await page.locator(triggers).count())return false
  const original=page.viewportSize()
  let {control,responsive}=await launcher(page)
  if(!control&&responsive&&original?.width>700){
    // Some dealers present this CTA only in the narrow layout.
    await page.setViewportSize({width:450,height:Math.max(960,original.height)})
    await page.waitForTimeout(400)
    control=(await launcher(page)).control
    if(!control)await page.setViewportSize(original)
  }
  if(!control)return false
  try{
    await control.click({timeout:2600})
  }catch{return false}
  await chooseAvailability(page,true)
  return true
}

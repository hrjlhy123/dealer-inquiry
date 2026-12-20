import {failInquiry,messageFor} from './inquiry-input.js'
import {profiles} from './inquiry-platforms.js'
import {openFoxInquiry} from './inquiry-fox.js'
import {priority} from './inquiry-ranking.js'
import {createHash} from 'node:crypto'

const fieldTypes=[
  // "Full Name" normalizes to "fullname" and otherwise matches "lname".
  ['name',/^(?:your|contact|full|customer)?name$/],
  ['first',/givenname|firstname|fname|forename|^first$/], ['last',/familyname|lastname|lname|surname|^last$/],
  ['email',/email/], ['phone',/phone|mobile|cellphone|telephone|^tel$|^telnumber/],
  ['zip',/postal|zip/], ['message',/comment|question|message|notes|inquirytext/]
]
const otherPurpose=/test drive|appt|appointment|finance|financing|pre.?qualif|credit|loan|lease calculator|trade.?in|service (?:request|center)|offer amount|make (?:us )?an offer|purchase|order now|reserve|login|newsletter|subscribe|register|sign in|employment|password|payment|deposit|disclaimer|price drop|price alert|price history|price details|price breakdown|rebate|incentive|similar price|expand|collapse|send to (?:a )?friend|price watch|track price/i
const interest=/availability|request (?:a |the )?(?:price|quote|info)|(?:ask|contact) (?:us|sales|dealer)|e.?price|price|pricing|quote|inquir|vehicle inquiry|more info|send (?:a )?message|contact form|interested|ask (?:a )?question/i
const action=/submit|send|request|ask|price|quote|inquir|availability|contact|^get information/i
const challenge=/captcha|verify (?:you|that you) are (?:a )?human|security check|access denied|unusual traffic|just a moment|are you a robot|automated requests/i
const lower=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'')
const priceDialog='.NewVDP [class*="modal-module--modal-wrap--"]'
// A dealer can render a price dialog without a form element or dialog role.
// Only accept the dealer's collection notice for this specific task. Do not
// extend permission to policy agreements, checkboxes or additional notices.
function needsPermission(text,form,allowContact){
  if(!form.priceDialog)return requiresConsent(text,allowContact)
  const copy=text.replace(/\s+/g,' ').trim()
  if(!/^Unlock Price\b/i.test(copy))return true
  const collection=/By clicking "Submit", you consent to your personal information being collected by this Dealer in accordance with its privacy policy\. SUBMIT$/i
  return !allowContact || !collection.test(copy) ||
    /agree|consent|marketing|arbitration|policy|terms|subscribe|authorize|permission|promotional/i.test(copy.replace(collection,''))
}
// A submit button can itself grant consent. An optional, unchecked
// marketing box alone does not imply permission to check it.
export function requiresConsent(text,allowContact=false) {
  const s=text.replace(/\s+/g,' ').replace(/[“”"‘’]/g,'').trim()
  const submission=/\bby (?:submitting|sending|completing|providing|entering|pressing|selecting|clicking)(?! (?:on )?(?:(?:the|this|a) )?(?:box|checkbox|check box|opt[- ]in))[^.!?]{0,145}?\b(?:consent|agree|authoriz\w*|accept|opt[- ]in|permission)\b/i
  const contact=/\b(?:may|will) (?:automatically )?(?:send (?:you )?(?:sms|text messages|marketing)|contact you (?:via|by|using) (?:automated|sms|text))\b/i
  if(!submission.test(s) && !contact.test(s))return false
  const separateTerms=/agree.{0,75}(?:terms of (?:use|service)|terms and conditions|arbitration|privacy policy)|binding agreement|credit (?:check|report)/i.test(s)
  const notices=/marketing|contact|calls?|telephone|phone number|text(?:ing| messages?)?|sms|autodial|promotions?/i.test(s)
  return !allowContact || separateTerms || !notices
}
export function fieldKind(input) {
  if(['checkbox','radio','password','file','hidden','submit','button'].includes(input.type)) return ''
  if(input.type==='email') return 'email'
  if(input.hints.some(h=>/postalcode|zipcode|^zip$/.test(lower(h))))return 'zip'
  if(input.type==='tel') return 'phone'
  for(const tag of input.hints){
    const kind=fieldTypes.find(([,re])=>re.test(lower(tag)))
    if(kind) return kind[0]
  }
  return ''
}
// A card for a related vehicle can open the same dialog as the main VDP.
// Compare explicit year, brand and model prompts before filling any fields.
export function matchesVehiclePrompt(text,item) {
  const displayed=text.matchAll(/\bVIN(?:\s*(?:#|number))?\s*[:#\s-]*([A-HJ-NPR-Z0-9]{13}\d{4})\b/ig)
  for(const [,vin] of displayed)if(item.vin&&vin.toUpperCase()!==item.vin.toUpperCase())return false
  const words=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
  const prompt=text.replace(/\s+/g,' ').match(/(?:availability of|question about|interested in)\s+(?:the |this )?(?:new )?(20[1-3]\d\s+[^.!?,]{2,115}?)(?: and |[.!?,]|$)/i)
  if(!prompt)return true
  const tokens=words(prompt[1]).split(' ').slice(0,3)
  return tokens.length>=3 && (' '+words(item.title)+' ').includes(' '+tokens.join(' ')+' ')
}
export function receipt(text) {
  const s=text.replace(/[‘’]/g,"'").replace(/\s+/g,' ')
  // A generic thank-you can appear beside a delivery error.
  if(/\b(?:unable to|failed to|error(?: while)?|cannot|[a-z]+n't|not) (?:(?:be|been) )?(?:submit(?:ted|ting)?|send(?:ing)?|sent|receiv(?:ed?|ing)|process(?:ed|ing)?)\b/i.test(s))return ''
  if(/\b(?:form|inquiry|request|message|submission) (?:has )?failed\b|(?:invalid|please (?:enter|correct|fill out)) (?:your |the )?(?:email|phone|name|following|highlighted)|something went wrong/i.test(s))return ''
  if(/\b(?:we(?:'ve| have)? (?:successfully )?(?:received|got) your (?:inquiry|request|information|message|submission|form)|your (?:inquiry|request|message|information|form|submission) (?:has been |was |is )?(?:successfully )?(?:received|sent|submitted)|(?:form|request|message|inquiry) submitted successfully)\b/i.test(s)) return 'received'
  if(/\b(?:thank you|thanks) for (?:your (?:request|message|inquiry|submission)|(?:contacting|reaching out to|getting in touch with) (?:us|our team|our dealership)|submitting (?:the |your )?(?:form|request|inquiry))\b/i.test(s)) return 'thanks'
  if(/\b(?:thank you|thanks)\b.{0,110}\b(?:will (?:be in touch|contact you|reach out|get back to you)|we'll (?:contact|reach out|get back))/i.test(s))return 'followup'
  return ''
}
export async function checkPage(page) {
  const text=(await page.locator('body').innerText({timeout:3000})).slice(0,50000)
  if(challenge.test((await page.title())+' '+text.slice(0,700))) failInquiry('challenge')
  return text
}

// Use only the site's visible privacy controls in the disposable context.
// Never force clicks through a banner or opt in to tracking or legal terms.
export async function dismissNotice(page){
  const banners=page.locator('[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent-banner" i],[role=dialog],[aria-label*="privacy" i],.ca-banner,[id*="termly" i],[class*="termly-banner"]')
  const controls=banners.locator('button:visible,[role=button]:visible,a[href="#"]:visible')
  const options=await controls.evaluateAll(nodes=>nodes.map((n,i)=>{
    const area=n.closest('[id*="cookie" i],[id*="consent" i],[class*="consent-banner" i],[role=dialog],[aria-label*="privacy" i],[id*="termly" i],[class*="termly-banner"]')||n.parentElement
    const label=(n.getAttribute('aria-label')||n.innerText||n.title||'').trim()
    const text=(area?.innerText||'').replace(/\s+/g,' ').slice(0,1800)
    if(n.disabled || n.form || area?.querySelector('input[type=email],input[type=tel]'))return null
    if(!n.closest('[id*="consent" i],.ca-banner,[class*="termly-banner"]') && !/cookies?|cookie preferences|tracking technologies|your privacy|privacy choices|consent preferences/i.test(text))return null
    if(/^(?:reject|decline|deny)(?: all)?(?: (?:optional|non[- ]essential|unnecessary))?(?: cookies)?$|^(?:(?:accept|allow|use) )?(?:only )?(?:necessary|essential)(?: cookies)?(?: only)?$/i.test(label))return {i,rank:0}
    if(/^(?:close|dismiss)(?: (?:cookie |privacy )?(?:notice|banner|dialog|popup|button))?$|^×$/i.test(label))return {i,rank:1}
    return null
  }).filter(Boolean))
  for(const option of options.sort((a,b)=>a.rank-b.rank)){
    try {await controls.nth(option.i).click({timeout:1500});return}catch{}
  }
}

// Only visible sales forms on the selected detail page qualify. Do not
// guess credit fields, check consent boxes or interact with challenges.
async function findForm(page,profile,car,platform) {
  const roots=page.locator(['form,[role=form],dialog,[role=dialog],.modal-content,[data-lead-form],.lead-form',profile?.forms,priceDialog].filter(Boolean).join(','))
  const models=await roots.evaluateAll((nodes,{selector,priceDialog})=>{
    const visible=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
      !e.closest('[hidden],[inert],[aria-hidden="true"]') && e.getBoundingClientRect().width>1 && e.getBoundingClientRect().height>1
    return nodes.map((root,index)=>{
      if(root.tagName!=='FORM' && root.querySelector('form'))return null
      const custom=root.matches(priceDialog)
      if(custom && (!visible(root)||!/^Unlock Price\s/i.test(root.innerText.trim())||
        root.querySelectorAll('.contact-formCont').length!==1 ||
        root.querySelectorAll('.contact-formCont button.contact-button').length!==1 ||
        root.querySelector('input[type=checkbox],input[type=radio],iframe,[role=checkbox]')))return null
      if(root.closest('.cta-module__leadForm-wrap.cta-module__panel:not(.cta-module__panel--is-active)'))return null
      const fields=[...root.querySelectorAll('input,textarea,select')].map((f,i)=>({
        i,type:f.type,tag:f.tagName,visible:visible(f),disabled:f.disabled,required:f.required || f.getAttribute('aria-required')==='true',
        checked:f.checked,selected:!!f.value,max:f.maxLength,
        updateNotice:f.type==='checkbox'&&f.labels?.length===1?f.labels[0].innerText:'',
        hints:[f.autocomplete,...Array.from(f.labels||[],l=>l.innerText),f.placeholder,f.getAttribute('aria-label'),f.name,f.id].filter(Boolean).map(t=>t.slice(0,100))
      })).filter(f=>f.visible&&!f.disabled)
      const buttons=[...root.querySelectorAll('button,input[type=submit],input[type=button],[role=button]')].map((b,i)=>({
        i,visible:visible(b),text:(b.innerText||b.value||b.getAttribute('aria-label')||'').trim().slice(0,110),
        action:b.getAttribute('formaction')||root.getAttribute('action')||'',type:b.type
      })).filter(b=>b.visible)
      const quickTitle=root.matches('.gform_quick_form')?root.parentElement?.parentElement?.querySelector('.da-quick-form-title-container')?.innerText:''
      const vehicleText=quickTitle?.trim().toLowerCase()==='text us' && root.method==='post' &&
        root.querySelector('[name="da_condition"]')?.value?.toLowerCase()==='new' &&
        root.querySelector('[name="da_vin"]')?.value?.toUpperCase()
      const title=[root.getAttribute('aria-label'),root.id,root.getAttribute('name'),quickTitle,root.querySelector('h1,h2,h3,h4,legend')?.innerText].filter(Boolean).join(' ').slice(0,260)
      const preferred=!!selector && root.matches(selector)
      const modal=!!root.closest('dialog[open],[role=dialog],.modal.show,.modal.in')
      const id=/^[A-Za-z][\w-]*$/.test(root.id) && document.querySelectorAll('#'+root.id).length===1?root.id:''
      return {index,id,fields,buttons,title,preferred,modal:modal||custom,priceDialog:custom,vehicleText,challenge:[...root.querySelectorAll('iframe[src*="captcha"],.g-recaptcha,.h-captcha,.cf-turnstile')].some(visible)}
    }).filter(f=>f?.buttons.length && f.fields.length)
  },{selector:profile?.forms||'',priceDialog})
  const candidates=[]
  for (const model of models) {
    const {fields,title,buttons}=model
    if(otherPurpose.test(title) || fields.some(f=>f.type==='password'||f.type==='file')) continue
    for(const f of fields) f.kind=fieldKind(f)
    const kinds=new Set(fields.map(f=>f.kind))
    if(model.priceDialog && (!car?.vin || !['first','last','email','phone','message'].every(k=>kinds.has(k)) ||
      buttons.filter(b=>action.test(b.text)).length!==1 || !buttons.some(b=>/^submit$/i.test(b.text))))continue
    if(!kinds.has('email') && !kinds.has('phone')) continue
    if(!kinds.has('first')&&!kinds.has('name')&&!kinds.has('message')) continue
    const unlock=profile===profiles.Overfuel && /\bform_UnlockPrice\b/i.test(title) && kinds.has('email') && kinds.has('first')
    const ask=profile===profiles.Overfuel && /\bform_AskQuestion\b/i.test(title) && kinds.has('message')
    const textInquiry=profile===profiles['Dealer Alchemist'] && model.vehicleText && model.vehicleText===car?.vin &&
      kinds.has('name')&&kinds.has('email')&&kinds.has('phone')
    if(/\btext us\b/i.test(title)&&!textInquiry)continue
    const send=buttons.filter(b=>(action.test(b.text)||((unlock||ask)&&/^continue$/i.test(b.text)))&&!otherPurpose.test(b.text+' '+b.action)&&!/^close|^cancel|^reset/i.test(b.text))
      .sort((a,b)=>Number(interest.test(b.text))-Number(interest.test(a.text)) || Number(b.type==='submit')-Number(a.type==='submit'))[0]
    if(!send) continue
    if(!ask&&!textInquiry&&!interest.test(title+' '+send.text) && !kinds.has('message') && !/contact|lead|vehicle/i.test(title+' '+send.action)) continue
    const label=title+' '+send.text
    const purpose=textInquiry?'text':model.priceDialog?'custom':
      /question/i.test(label)?'question':/availability|available/i.test(label)?'availability':
      /price|quote/i.test(label)?'price':'contact'
    const score=priority(platform,purpose)*3+(model.modal?24:0)+(model.preferred?8:0)+(interest.test(title)?8:0)+(interest.test(send.text)?6:0)+(kinds.has('message')?3:0)+(kinds.has('email')?2:0)-fields.length/100
    candidates.push({...model,send,score,purpose})
  }
  const selected=candidates.sort((a,b)=>b.score-a.score)[0]
  if(!selected)return null
  // A delayed dialog or banner can change the index of every following form.
  const root=selected.id?page.locator('#'+selected.id):roots.nth(selected.index)
  const named=root.getByRole('button',{name:selected.send.text,exact:true})
  const button=await named.count()===1?named:root.locator('button,input[type=submit],input[type=button],[role=button]').nth(selected.send.i)
  return {...selected,root,button}
}

// Return only the form shape and whether the expected profile was present.
// Field values, form tokens and the action URL stay out of the report.
export async function describeStrategy(form,contact){
  const data=await form.root.evaluate((root,c)=>{
    const values=[...root.querySelectorAll('input')].filter(n=>n.offsetWidth&&!n.disabled&&
      n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).map(n=>n.value.trim().toLowerCase())
    const has=s=>values.includes(s.toLowerCase())
    const complete=(has(c.first+' '+c.last)||has(c.first)&&has(c.last))&&has(c.email)&&
      values.some(v=>v.replace(/\D/g,'').replace(/^1(?=\d{10}$)/,'')===c.phone.replace(/\D/g,''))
    return {complete,overlay:!!root.closest('.cy-test-slideout,.modal-slide,[role=dialog],dialog[open],.modal.show')}
  },contact)
  const shape=[form.fields.map(f=>[f.type,f.kind,f.required]),form.send.type,form.send.text,
    form.send.action.split(/[?#]/)[0]]
  return {purpose:form.purpose,route:form.opened||form.modal||data.overlay?'dialog':'inline',
    complete:data.complete,signature:createHash('sha256').update(JSON.stringify(shape)).digest('hex').slice(0,20)}
}

async function findOpener(page,profile) {
  // Explicit vehicle inquiry openers only, including JS dialogs and hash links.
  const openers=page.locator(['button,a[href^="#"],a[href^="javascript:" i],a:not([href]),[role=button],input[type=button],[data-toggle=modal],[data-bs-toggle=modal]',profile?.opener].filter(Boolean).join(','))
  const targets=await openers.evaluateAll((list,selector)=>list.map((b,i)=>({
    i,text:(b.innerText||b.value||b.getAttribute('aria-label')||'').trim(),
    submit:!!b.closest('form,[role=form]') || !!b.form,
    preferred:!!selector && b.matches(selector),
    otherCar:!!b.closest('[class*="similar-"],[class*="related-"],[class*="recommended-"],[class*="vehicle-card"],[class*="inventory-card"]'),
    disabled:b.disabled || b.closest('[hidden],[inert],[aria-hidden=true]')!==null ||
      !b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) ||
      (b.tagName==='A' && !/^(?:#.*|javascript:\s*void\(0\);?)?$/i.test(b.getAttribute('href')||''))
  })),profile?.opener||'')
  const question=b=>profile===profiles.Overfuel&&/^questions\?$/i.test(b.text)
  const score=b=>(question(b)?12:0)+(profile?.prefer.test(b.text)?16:0)+(b.preferred?8:0)+
    (/^(?:(?:check|confirm) availability|request (?:a )?quote|get (?:our |your )?(?:e-?)?price)$/i.test(b.text)?4:0)+(/availability|quote|price/i.test(b.text)?1:0)
  const choices=targets.filter(b=>!b.disabled&&!b.submit&&!b.otherCar&&b.text.length<=75&&(interest.test(b.text)||(b.preferred&&profile?.prefer.test(b.text))||question(b))&&!otherPurpose.test(b.text)&&
      !/send|submit|print|window sticker|apply|invite|newsletter|chat|text us|\$|pricing info|pricing detail|view pricing/i.test(b.text))
    .sort((a,b)=>score(b)-score(a))
  for(const b of choices.slice(0,4)){
    const button=openers.nth(b.i)
    if(profile===profiles.DealerOn && !await button.click({trial:true,timeout:750}).then(()=>true,()=>false))continue
    return button
  }
  return null
}

export async function discoverForm(page,platform,car) {
  const profile=profiles[platform]
  if(profile)await page.waitForLoadState('load',{timeout:6500}).catch(()=>{})
  await dismissNotice(page)
  // Form setup may add its dialog launcher asynchronously. Click at most once.
  let opened=platform==='Fox Dealer' && await openFoxInquiry(page)
  for(let i=0;i<(profile?28:16);i++) {
    if(i===2||i===7)await dismissNotice(page)
    const candidate=await findForm(page,profile,car,platform)
    if(candidate) {
      candidate.opened=opened
      if(platform!=='Fox Dealer'||candidate.modal)return candidate
      // Fox Dealer can render an inactive slide-out at full size off screen.
      const clickable=await candidate.button.click({trial:true,timeout:650}).then(()=>true,()=>false)
      if(clickable)return candidate
    }
    // Server-rendered drawers need time to attach their event handlers.
    const waitForApp=['DealerOn','Dealer Tower','Overfuel'].includes(platform)&&i<3
    const button=opened || platform==='Fox Dealer' || waitForApp?null:await findOpener(page,profile)
    if(button){
      opened=true
      try{await button.click({timeout:3500})}
      catch(error){if(process.env.FIXTURE_TRACE==='1')console.warn(error.message.slice(0,850))}
    }else await page.waitForTimeout(250)
  }
  if(await page.locator('iframe[src*="captcha"]:visible,.h-captcha:visible,.cf-turnstile:visible').count())failInquiry('challenge')
  failInquiry('noForm')
}

export function inquiryUpdateNotice(text) {
  const s=(text||'').replace(/\s+/g,' ').trim()
  return /^By submitting this form, you agree to receive text updates regarding your inquiry(?: or appointment)?\. Message and data rates may apply\. Message frequency varies\. Reply HELP for help or STOP to opt out\.\s*\*?$/i.test(s)
}
async function verifyFormVehicle(form,item){
  const {prompt,vins}=await form.root.evaluate(n=>{
    const container=n.closest('[role=dialog],dialog,.modal')||n
    // Adjacent inline elements can join a VIN to a label in innerText.
    const snippets=[...container.querySelectorAll('span,strong,small,label,p,legend')]
      .filter(el=>el.offsetWidth&&/\bVIN\b/i.test(el.innerText))
      .map(el=>el.innerText.slice(0,120))
    const vins=[...n.querySelectorAll('input[name]')]
      .filter(el=>/^(?:(?:da|vehicle)[_-]?)?vin$/i.test(el.name))
      .map(el=>el.value.trim()).filter(v=>/^[A-HJ-NPR-Z0-9]{13}\d{4}$/i.test(v))
    return {prompt:[container.innerText.slice(0,600),...snippets].join(' '),vins}
  })
  if(!matchesVehiclePrompt(prompt,item)||vins.some(v=>item.vin&&v.toUpperCase()!==item.vin.toUpperCase()))failInquiry('vehicle')
  if(form.vehicleText&&!await form.root.evaluate((n,vin)=>n.querySelector('[name="da_vin"]')?.value?.toUpperCase()===vin &&
    n.querySelector('[name="da_condition"]')?.value?.toLowerCase()==='new',item.vin))failInquiry('vehicle')
}
export async function fillForm(page,form,job,item,dealerZip,allowContact=false,allowUpdates=false) {
  if(form.challenge)failInquiry('challenge')
  if(form.vehicleText&&(!allowContact||job.mode!=='auto'))failInquiry('consent')
  await verifyFormVehicle(form,item)
  const existingOptIn=await form.root.evaluate(n=>[...n.querySelectorAll('input[type=checkbox]:checked,[role=checkbox][aria-checked=true]')].some(c=>{
    const label=c.labels?.[0]?.innerText||c.parentElement?.innerText||''
    return /marketing|receive|agree|consent|phone calls|messages|sms|terms|privacy/i.test(label)
  }))
  if(existingOptIn)failInquiry('consent')
  if(needsPermission(await form.root.innerText(),form,allowContact))failInquiry('consent')
  const {first,last,email,phone}=job.contact
  const zip=job.mode==='auto'?dealerZip:job.contact.zip
  const values={first,last,email,phone,zip,name:first+' '+last,message:messageFor(job,item)}
  const origin=new URL(page.url())
  const action=new URL(form.send.action||origin.href,origin)
  if(action.origin!==origin.origin)failInquiry('unsafe')
  // An availability dialog can relabel its original button as "Submit".
  // Bind to that exact node so an unrelated new button cannot take its place.
  const original=await form.button.elementHandle({timeout:1800})
  if(!original)failInquiry('button')
  const filled=new Set()
  let lastInput,phoneInput,allowedUpdateIndex=-1
  const digits=phone.replace(/\D/g,'').slice(-10)
  const matchesPhone=async input=>(await input.inputValue()).replace(/\D/g,'').replace(/^1(?=\d{10}$)/,'')===digits
  for(const field of form.fields) {
    const {kind,required,type,selected,checked}=field
    if(['checkbox','radio'].includes(type)) {
      if(allowContact && allowUpdates && job.mode==='auto' && type==='checkbox' && required && !checked && inquiryUpdateNotice(field.updateNotice)){
        const control=form.root.locator('input,textarea,select').nth(field.i)
        const stillSame=await control.evaluate(n=>n.type==='checkbox'&&n.required&&!n.checked&&n.labels?.length===1&&!n.labels[0].querySelector('a')?n.labels[0].innerText:'')
        if(!inquiryUpdateNotice(stillSame))failInquiry('consent')
        await control.check({timeout:2200})
        allowedUpdateIndex=field.i
        continue
      }
      if((!checked&&required) || (checked && (type==='checkbox' || /opt|marketing|sms|text|consent|subscribe|agree/i.test(field.hints.join(' ')))))failInquiry('consent')
      continue
    }
    const input=form.root.locator('input,textarea,select').nth(field.i)
    if(field.tag==='SELECT'){
      if(form.priceDialog){
        if(await input.getAttribute('name')!=='contact_preference')failInquiry('fields')
        const emailOption=input.locator('option').filter({hasText:/^\s*email\s*$/i})
        if(await emailOption.count()!==1)failInquiry('fields')
        await input.selectOption({label:(await emailOption.innerText()).trim()})
        continue
      }
      if(required&&!selected){
        const choices=await input.locator('option').evaluateAll(opts=>opts.map(o=>({text:o.text.trim(),value:o.value})))
        const choice=choices.find(o=>o.value && /^(email|e-mail|sales|new vehicle sales|internet sales|price quote)$/i.test(o.text))
        if(!choice)failInquiry('fields')
        await input.selectOption(choice.value)
      }
      continue
    }
    if(!kind || !values[kind]) {
      if(required&&!selected)failInquiry(kind==='zip'?'zip':'fields')
      continue
    }
    if(filled.has(kind)&&!required)continue
    let value=values[kind]
    if(kind==='phone' && field.max>=10 && field.max<value.length)value=digits
    if(kind==='message' && field.max>0)value=value.slice(0,field.max)
    if(required && field.max>0 && value.length>field.max) failInquiry('fields')
    await input.fill(value,{timeout:2500})
    lastInput=input
    if(kind==='phone') {
      // Some native patterns accept only digits. Keep the number unchanged.
      if(await input.evaluate(n=>n.validity.patternMismatch && !!n.form))await input.fill(digits)
      if(!await matchesPhone(input)){
        await input.fill('')
        await input.pressSequentially(digits)
      }
      if(!await matchesPhone(input))failInquiry('fields')
      phoneInput=input
    }
    filled.add(kind)
  }
  if(!filled.has('email')&&!filled.has('phone'))failInquiry('fields')
  // Let native change/blur handlers finish before checking a disabled button.
  // No click or outbound form action is attempted while waiting.
  if(lastInput)await lastInput.blur({timeout:1500})
  const deadline=Date.now()+1600
  while(!await original.isEnabled().catch(()=>failInquiry('button'))){
    if(Date.now()>=deadline)failInquiry('fields')
    await page.waitForTimeout(100)
  }
  const valid=await form.root.evaluate((root,{allowed,standalone})=>{
    const controls=[...root.querySelectorAll('input,textarea,select')]
    if(controls.some((n,i)=>n.type==='checkbox'&&n.checked&&i!==allowed)||
       root.querySelector('[role=checkbox][aria-checked=true]'))return 'consent'
    // A standalone React dialog owns its validation. A stale eight-digit
    // pattern conflicts with the widget's own US phone mask. Keep the exact
    // digits and let the enabled UI decide. Never change DOM constraints.
    if(standalone && (root.querySelector('[aria-invalid=true]') ||
      /invalid|please (?:enter|correct)|required field/i.test(root.innerText)))return 'fields'
    if(controls.some(n=>{
      if(!n.willValidate||n.validity.valid)return false
      if(standalone&&!n.form&&n.type==='tel'&&n.name==='phoneNumber'&&
        n.pattern==='[0-9]{3}-[0-9]{2}-[0-9]{3}'&&n.validity.patternMismatch&&
        !n.validity.customError&&!n.validity.tooLong&&!n.validity.tooShort&&
        /^\(\d{3}\) \d{3}-\d{4}$/.test(n.value))return false
      return true
    }))return 'fields'
    return ''
  },{allowed:allowedUpdateIndex,standalone:form.priceDialog})
  if(valid)failInquiry(valid)
  if(phoneInput&&!await matchesPhone(phoneInput))failInquiry('fields')
  await verifyFormVehicle(form,item)
  const current=await form.root.evaluate((root,n)=>({
    inside:root.contains(n)&&n.isConnected&&(!n.form||n.form===root||root.contains(n.form)),
    text:(n.innerText||n.value||n.getAttribute('aria-label')||'').trim(),
    action:n.getAttribute('formaction')||n.form?.getAttribute('action')||root.getAttribute('action')||''
  }),original)
  if(!current.inside||current.text!==form.send.text&&!/^(?:submit|send)(?: (?:inquiry|request|message))?$/i.test(current.text))failInquiry('button')
  if(new URL(current.action||origin.href,origin).href!==action.href)failInquiry('unsafe')
  if(needsPermission(await form.root.innerText(),form,allowContact))failInquiry('consent')
  if(await form.root.locator('iframe[src*="captcha"]:visible,.cf-turnstile:visible,.h-captcha:visible').count())failInquiry('challenge')
  return original
}

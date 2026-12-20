import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {openFoxInquiry} from '../scripts/inquiry-fox.js'
import {launchInquiryBrowser} from '../scripts/inquiry-engine.js'

let browser
before(async()=>{browser=await launchInquiryBrowser()})
after(async()=>{await browser?.close()})
async function fixture(t,body) {
  const page=await browser.newPage({viewport:{width:1440,height:1050}})
  t.after(()=>page.close())
  await page.route('**/*',route=>route.abort())
  await page.setContent('<h1>New 2026 Nissan Kicks S</h1><script>window.actions=[];document.addEventListener("click",e=>{if(e.target.tagName==="BUTTON")actions.push(e.target.id)})</script>'+body)
  return page
}

test('Fox opens an eligible mobile-only inquiry and selects only the visible availability topic',async t=>{
  const page=await fixture(t,'<style>@media(min-width:700px){.cta-module__ctas-wrap{display:none}}</style>'+
    '<div class="cta-module__ctas-wrap"><button class="btn-leadForm-toggle" id="ask" onclick="setTimeout(()=>document.querySelector(\'form\').hidden=false,120)">Ask about this 2026 Nissan Kicks</button></div>'+
    '<form hidden class="cta-module__leadForm-wrap cta-module__panel--is-active">'+
    '<label class="radio-lead__label"><input name="radio-lead-comment" class="radio-test-drive" type="radio">Schedule Test Drive</label>'+
    '<label class="radio-lead__label"><input name="radio-lead-comment" class="radio-check-avail" type="radio">Check Availability</label>'+
    '<button type="submit" class="leadForm--submit" id="offer">Make Us an Offer!</button></form>')
  assert.equal(await openFoxInquiry(page),true)
  assert.equal(await page.locator('.radio-check-avail').isChecked(),true)
  assert.equal(await page.locator('.radio-test-drive').isChecked(),false)
  assert.deepEqual(await page.evaluate(()=>window.actions),['ask'])
})

test('Fox excludes test drives, other vehicles, send controls and offers',async t=>{
  const page=await fixture(t,'<div class="related-cars"><button class="btn-leadForm-toggle">Check Availability</button></div>'+
    '<div data-vin="1FTFW3L53RKD71219"><button class="btn-leadForm-toggle">Check Availability</button></div>'+
    '<button class="btn-leadForm-toggle">Ask about this 2025 Nissan Sentra</button>'+
    '<button class="btn-leadForm-toggle">Schedule Test Drive</button>'+
    '<button class="btn-leadForm-toggle">Make Us an Offer!</button>'+
    '<form><button class="btn-leadForm-toggle">Click for Best Price!</button></form>'+
    '<button class="btn-leadForm-toggle" hidden>Ask us anything</button>')
  assert.equal(await openFoxInquiry(page),false)
  assert.deepEqual(await page.evaluate(()=>window.actions),[])
  assert.equal(page.viewportSize().width,1440)
})

test('Fox keeps an existing lead panel and leaves the submission to the guarded engine',async t=>{
  const page=await fixture(t,'<button class="btn-leadForm-toggle">Check availability</button>'+
    '<div class="cta-module__leadForm-wrap cta-module__panel--is-active"><button>Submit</button></div>')
  assert.equal(await openFoxInquiry(page),false)
  assert.deepEqual(await page.evaluate(()=>window.actions),[])
})

test('Fox uses a visible label on the active panel, ignoring hidden panels and unrelated radio controls',async t=>{
  const page=await fixture(t,'<form hidden class="cta-module__leadForm-wrap"><label class="radio-lead__label"><input type="radio" class="radio-check-avail" name="radio-lead-comment">Check Availability</label></form>'+
    '<form class="cta-module__leadForm-wrap cta-module__panel--is-active">'+
    '<label class="radio-lead__label"><input type="radio" class="radio-check-avail" name="radio-lead-comment">Check Availability</label></form>')
  assert.equal(await openFoxInquiry(page),true)
  assert.equal(await page.locator('form[hidden] input').isChecked(),false)
  assert.equal(await page.locator('form:not([hidden]) input').isChecked(),true)
  assert.equal(await openFoxInquiry(page),false)
  assert.deepEqual(await page.evaluate(()=>window.actions),[])
})

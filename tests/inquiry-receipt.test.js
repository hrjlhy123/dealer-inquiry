import test from 'node:test'
import assert from 'node:assert/strict'
import {receipt} from '../scripts/inquiry-form.js'

test('receipt recognizes straight and typographic apostrophes in acknowledgements',()=>{
  for(const text of ["We've received your inquiry.",'We’ve received your inquiry.','We’ve\nreceived your request.']){
    assert.equal(receipt(text),'received',text)
  }
  assert.equal(receipt('Thank you! We’ll contact you shortly.'),'followup')
})

test('delivery failures override an acknowledgement anywhere on the page',()=>{
  for(const text of [
    'Failed to send. Thank you for your inquiry.',
    'Unable to submit your request. We’ve received your inquiry.',
    'Thank you for contacting us! Your message could not be sent.',
    'Your submission failed. Thank you for your request.',
    'We haven’t received your message. Thanks for reaching out to us.',
    'Thank you for your inquiry. Error while processing the form.'
  ])assert.equal(receipt(text),'',text)
})

test('generic thanks, intent and negative statements are not receipts',()=>{
  for(const text of [
    'Thank you for visiting our site.',
    'We’ve selected vehicles you may like.',
    'Submit your inquiry to contact us.',
    'We have not received your request.',
    'Your message was not sent.'
  ])assert.equal(receipt(text),'',text)
})

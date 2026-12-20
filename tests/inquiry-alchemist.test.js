import test from 'node:test'
import assert from 'node:assert/strict'
import {orderAlchemistVehicles,alchemistDetail} from '../scripts/inquiry-alchemist.js'

const item=(id,year,model)=>{
  const vin='1FTFW3L53RKD7'+String(id).padStart(4,'0')
  return {vin,details:'https://shop.example.org/vehicle/New/'+year+'/Ford/'+model+'/'+vin+'/'}
}
test('the entire feed contributes candidates before limiting to the first few detail visits',()=>{
  const feed=[...Array.from({length:12},(_,i)=>item(i,2027,'Escape')),item(12,2026,'Bronco'),item(13,2026,'Maverick'),item(14,2026,'Maverick')]
  const result=orderAlchemistVehicles(feed,2026)
  assert.deepEqual(result.slice(0,3),[feed[14],feed[12],feed[13]])
  assert.equal(feed[0].vin,item(0,2027,'Escape').vin)
  assert.equal(new Set(result).size,feed.length)
})
const selected=item(42,2026,'Maverick')
const label='New 2026 Ford Maverick XL'
const page={
  url:selected.details,title:'Cargo box 2025+',text:label+' Stock 123 VIN '+selected.vin+' Condition New',
  rejected:false,items:[{vin:selected.vin,title:label,negative:false}]
}
test('a matching VIN and visible vehicle heading supersede an accessory heading',()=>{
  assert.equal(alchemistDetail(page).title,label)
  assert.equal(alchemistDetail({...page,text:label}).title,page.title)
  assert.equal(alchemistDetail({...page,items:[{vin:'unrelated',title:label}]}).title,page.title)
  assert.equal(alchemistDetail(page).rejected,false)
})
test('the current listing status can supersede positive stock metadata, never the reverse',()=>{
  for(const status of ['Sale Pending','Vehicle is in build phase','reserved','In Transit','coming soon','Sold out']){
    assert.equal(alchemistDetail({...page,text:page.text+' '+status}).rejected,true)
  }
  assert.equal(alchemistDetail({...page,rejected:true}).rejected,true)
  assert.equal(alchemistDetail({...page,items:[{...page.items[0],negative:true}]}).rejected,true)
})

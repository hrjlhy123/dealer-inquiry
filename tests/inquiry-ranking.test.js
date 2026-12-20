import test from 'node:test'
import assert from 'node:assert/strict'
import {assess,rankChecks} from '../scripts/inquiry-ranking.js'

function inspection(site=0,car=site){
  const website='https://lot'+site+'.example.org/'
  const vin='1FTFW3L53RKD7'+(1219+car)
  return {
    mode:'inspect',code:'formFound',submitted:false,confirmed:false,
    website,details:website+'vehicle/new/'+vin+'/',vehicle:{vin},
    platform:'Dealer Alchemist',strategy:{route:'inline',purpose:'price',complete:true}
  }
}
const pair=first=>[first,structuredClone(first)]

test('supported forms qualify for ranking without counting as receipts',()=>{
  for(const [platform,purpose] of [
    ['Dealer Alchemist','price'],['Dealer Alchemist','availability'],
    ['Dealer Alchemist','contact'],['Overfuel','availability']
  ]){
    for(const route of ['inline','dialog']){
      const result=inspection()
      result.platform=platform
      result.strategy={route,purpose,complete:true}
      const verdict=assess(result)
      assert.equal(verdict.eligible,true,platform+' '+purpose+' '+route)
      assert.ok(Number.isFinite(verdict.score))
      assert.equal(result.confirmed,false)
      assert.equal(result.submitted,false)
    }
  }
})

test('a familiar provider alone cannot qualify a failed or unverifiable inspection',()=>{
  const base=inspection()
  for(const change of [
    {mode:'auto'},{submitted:true},{confirmed:true},{code:'noForm'},{code:'timeout'},
    {code:'access'},{code:'challenge'},{code:'consent'},{code:'unsafe'},
    {website:'bad url'},{details:''},{details:'https://other.example.org/new/'+base.vehicle.vin},
    {vehicle:null},{vehicle:{vin:''}},{vehicle:{vin:'NOT-A-VIN'}},
    {platform:'DealerOn'},{platform:'Overfuel'},{strategy:null},
    {strategy:{...base.strategy,complete:false}},
    {strategy:{...base.strategy,route:'unknown'}},
    {strategy:{...base.strategy,purpose:'test drive'}}
  ]){
    const verdict=assess({...base,...change})
    assert.equal(verdict.eligible,false,JSON.stringify(change))
    assert.ok(verdict.reason)
  }
})

test('two matching passes are required before selecting a site',()=>{
  const first=inspection()
  const availability={...first,strategy:{...first.strategy,purpose:'availability'}}
  const changed=[
    [first],
    [{...first,code:'access'},first],
    [first,{...first,code:'noForm'}],
    [first,{...first,website:inspection(1).website}],
    [first,{...first,vehicle:inspection(1).vehicle}],
    [first,{...first,details:first.details+'?different=1'}],
    [first,{...first,strategy:{...first.strategy,route:'dialog'}}],
    [first,availability],
    [availability,{...availability,platform:'Overfuel'}]
  ]
  assert.deepEqual(rankChecks(changed),[])
  assert.deepEqual(rankChecks([pair(first)]),[first])
})

test('ranking keeps one site per normalized host and one site per VIN',()=>{
  const first=inspection()
  const alias=inspection(0,1)
  alias.website=alias.website.replace('https://','https://www.')
  alias.details=alias.details.replace('https://','https://www.')
  const sameVehicle=inspection(2,0)
  const next=inspection(3)
  assert.ok(assess(alias).eligible && assess(sameVehicle).eligible)
  assert.deepEqual(rankChecks([first,alias,sameVehicle,next].map(pair),2),[first,next])
})

test('ranking is stable within score ties and caps even an oversized request at ten',()=>{
  const rows=Array.from({length:14},(_,i)=>inspection(i))
  rows[11].platform='Overfuel'
  rows[11].strategy={route:'dialog',purpose:'availability',complete:true}
  const sorted=rows.slice().sort((a,b)=>assess(b).score-assess(a).score)
  const pairs=rows.map(pair)
  assert.deepEqual(rankChecks(pairs),sorted.slice(0,10))
  assert.deepEqual(rankChecks(pairs,50),sorted.slice(0,10))
  assert.deepEqual(rankChecks(pairs,3),sorted.slice(0,3))
})

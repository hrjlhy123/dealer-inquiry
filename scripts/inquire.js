import {inspectInquiry,performInquiry} from './inquiry-engine.js'
const args=process.argv.slice(2)
const inspect=args[0]==='--inspect'
if(inspect)args.shift()
const allowContact=args[0]==='--allow-contact'
if(allowContact)args.shift()
const allowInquiryUpdates=allowContact&&args[0]==='--allow-inquiry-updates'
if(allowInquiryUpdates)args.shift()
const [website,...extra]=args
if(!website || extra.length || website==='--help'){
  console.error('Usage: node scripts/inquire.js [--inspect] [--allow-contact [--allow-inquiry-updates]] <authorized-dealership-homepage>')
  console.error('The default sends one live Test Lead inquiry. The optional --inspect flag only checks form compatibility.')
  console.error('Use --allow-contact only with permission for contact linked to submission. Add --allow-inquiry-updates only with explicit permission for required inquiry text updates.')
  process.exitCode=website==='--help'?0:2
} else {
  try{
    const options={allowContact,allowInquiryUpdates,update:r=>console.error(r.step)}
    const result=inspect?await inspectInquiry(website,options):
      await performInquiry({website,mode:'auto',confirmed:true},options)
    console.log(JSON.stringify(result,null,2))
    process.exitCode=result.confirmed?0:1
  } catch(error){
    console.error(error.inquiryCode||'Could not run inquiry')
    process.exitCode=2
  }
}

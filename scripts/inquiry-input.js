import {homepage,publicLink} from '../worker/transport.js'

export const testContact=Object.freeze({
  first:'Test',last:'Lead',phone:'847-654-3210',email:'test@gmail.com',zip:''
})
const safe=(s,n)=>typeof s==='string'&&s.trim().length<=n&&!/[\x00-\x1f\x7f]/.test(s)?s.trim():''
const name=s=>/^[\p{L}\p{M} .'-]+$/u.test(safe(s,48))?s.trim():''
export const vinPattern=/\b[A-HJ-NPR-Z0-9]{13}\d{4}\b/i
export const failInquiry=code=>{throw Object.assign(new Error(code),{inquiryCode:code})}

export function parseInquiry(value){
  const {mode,website,confirmed,vehicle={},contact={}}=value||{}
  const home=homepage(website)
  if(!home || confirmed!==true || !['price','auto'].includes(mode)) failInquiry('invalid')
  if(mode==='auto') return {mode,website:home,contact:{...testContact}}
  const details=publicLink(vehicle?.details,home)
  const title=safe(vehicle?.title,120)
  const vin=safe(vehicle?.vin,17).toUpperCase()
  const stock=safe(vehicle?.stock,40)
  if(!details || details===home || !title || !/^https:\/\//i.test(vehicle?.details) ||
     (vin && !/^[A-HJ-NPR-Z0-9]{13}\d{4}$/.test(vin)) ||
     (stock && !/^[\w .#/-]+$/.test(stock))) failInquiry('invalid')
  const c={first:name(contact?.first),last:name(contact?.last),email:safe(contact?.email,160),phone:safe(contact?.phone,26),zip:safe(contact?.zip,5)}
  if(!c.first||!c.last||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(c.email) ||
    !/^[+().\d -]+$/.test(c.phone) || !/^1?\d{10}$/.test(c.phone.replace(/\D/g,'')) ||
    (c.zip && !/^\d{5}$/.test(c.zip))) failInquiry('invalid')
  return {mode,website:home,vehicle:{title,vin,stock,details},contact:c}
}
export function messageFor(job,item){
  const reference=item.vin?' (VIN '+item.vin+')':item.stock?' (stock '+item.stock+')':''
  return job.mode==='auto'?'This is a test inquiry for '+item.title+reference+'. No follow-up is needed.':
    'Please confirm availability and the selling price for '+item.title+reference+'. Thank you.'
}
export function fallback(code,status='not_sent') {
  return {status,code,step:'home',submitted:false,confirmed:false}
}

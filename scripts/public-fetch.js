import {lookup} from 'node:dns'
import ipaddr from 'ipaddr.js'

export function isPublicIP(value) {
  try {
    const ip=ipaddr.process(value)
    if(ip.range()!=='unicast') return false
    return ip.kind()==='ipv4' || ip.match(ipaddr.parse('2000::'),3)
  } catch {return false}
}

export function external(hostname,opts,finish) {
  lookup(hostname,{all:true},(error,addresses)=>{
    if(error) return finish(error)
    if(!addresses.length || addresses.some(x=>!isPublicIP(x.address))) return finish(new Error('Non-public host'))
    const preferred=addresses.find(x=>x.family===4)||addresses[0]
    if(opts.all) return finish(null,addresses)
    finish(null,preferred.address,preferred.family)
  })
}

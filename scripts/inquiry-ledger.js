import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

// Only live automatic tests use this ledger. No contact values, cookies or
// request bodies are stored. An uncertain response must never release a claim.
export function inquiryLedger(directory=fileURLToPath(new URL('../.cache/inquiry-sent/',import.meta.url))){
  function filename(website){
    const domain=new URL(website).hostname.toLowerCase().replace(/^www\./,'')
    return join(directory,createHash('sha256').update(domain).digest('hex')+'.json')
  }
  return {
    has:website=>existsSync(filename(website)),
    claim(website){
      mkdirSync(directory,{recursive:true,mode:0o700})
      try{
        writeFileSync(filename(website),JSON.stringify({claimedAt:new Date().toISOString()})+'\n',
          {flag:'wx',mode:0o600,flush:true})
        return true
      }catch(e){
        if(e.code==='EEXIST')return false
        throw e
      }
    }
  }
}

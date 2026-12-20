import robotsParser from 'robots-parser'

const agent = 'DealerAtlas'
export const readerHeaders = {
  'user-agent':agent+'/1.0 (read-only vehicle inventory search)',
  'accept':'text/html,application/xhtml+xml,text/plain;q=0.9'
}
const redirects = new Set([301,302,303,307,308])
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))

export function fail(code, status) {
  throw Object.assign(new Error(code),{code,status})
}

// Start at a public homepage, never at an arbitrary user-supplied path.
export function homepage(input,fromDirectory=false) {
  if(typeof input!=='string' || !input.trim() || /[\s\\@]/.test(input) || input.length>2048) return null
  const url = publicLink(input.includes('://') ? input : 'https://'+input,undefined,fromDirectory)
  if(!url) return null
  return new URL(url).origin+'/'
}
export function publicLink(raw,base,fromDirectory=false) {
  if(typeof raw!=='string'|| !raw.trim() || /[\\\u0000-\u001f]/.test(raw) || raw.length>2048) return ''
  try {
    const u=new URL(raw.trim(),base)
    if(!['http:','https:'].includes(u.protocol) || u.username || u.password || u.port) return ''
    if (u.hostname.length>253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(u.hostname)) return ''
    if (/\.(?:local|localhost|internal|test|example|invalid|lan|arpa|onion|home|corp|localdomain|private|gov|mil|edu)$/.test(u.hostname)) return ''
    if (/(?:^|\.)(?:localtest\.me|nip\.io|sslip\.io)$/.test(u.hostname)) return ''
    // Keep arbitrary hosted URLs out of the interactive proxy. Bundled
    // multi-tenant sites use their exact public host with no sibling redirects.
    if (/(?:^|\.)chatgpt\.site$/.test(u.hostname) &&
        (!/^[a-z0-9-]+\.[a-z0-9-]+\.chatgpt\.site$/.test(u.hostname) ||
         (base ? new URL(base).hostname!==u.hostname : fromDirectory!==true))) return ''
    u.protocol='https:'
    if (base) {
      const root=new URL(base).hostname.replace(/^www\./,'')
      const site=u.hostname.replace(/^www\./,'')
      if (root!==site && !site.endsWith('.'+root)) return ''
    }
    return u.href
  } catch {return ''}
}

async function readPage(response,limit) {
  const reader=response.body?.getReader()
  if (!reader) return ''
  const decoder=new TextDecoder()
  let body='',size=0
  try {
    while(true) {
      const {done,value}=await reader.read()
      if(done) break
      size+=value.byteLength
      if(size>limit) fail('large')
      body+=decoder.decode(value,{stream:true})
    }
    return body+decoder.decode()
  } finally {
    try { await reader.cancel() } catch {}
  }
}

export function createReader(requestPage=fetch,{timeout=12000}={}) {
  // A short, size-bounded cache per process. Only public, successful responses
  // are reused. This also coalesces simultaneous searches of the same page.
  const cache=new Map(), pending=new Map(), lastVisit=new Map()
  let bytes=0
  const expire = key=>{bytes-=cache.get(key).size;cache.delete(key)}

  async function read(url,robots,delay) {
    const origin=new URL(url).origin
    const start=Math.max(Date.now(),(lastVisit.get(origin)||0)+delay)
    if(start-Date.now()>4500) fail('limited')
    lastVisit.set(origin,start)
    if(lastVisit.size>250) lastVisit.delete(lastVisit.keys().next().value)
    if(start>Date.now()) await wait(start-Date.now())
    const controller=new AbortController()
    const stop=setTimeout(()=>controller.abort(),timeout)
    try {
      const res=await requestPage(url,{headers:readerHeaders,signal:controller.signal,redirect:'manual'})
      if (redirects.has(res.status)) {
        await res.body?.cancel()
        const redirect=publicLink(res.headers.get('location'),url)
        if(!redirect) fail('redirect')
        return {redirect}
      }
      if(!res.ok) {
        await res.body?.cancel()
        if (robots && [404,410].includes(res.status)) return {body:''}
        if ([401,403,407,451].includes(res.status)) fail('blocked',res.status)
        if(res.status===429) fail('limited',429)
        fail('unavailable',res.status)
      }
      const type=res.headers.get('content-type')||''
      if (type && !/(?:html|text\/plain|(?:text|application)\/xml)/i.test(type)) {
        await res.body?.cancel()
        fail('unreadable')
      }
      const body=await readPage(res,robots?512000:4_500_000)
      if(/<title[^>]*>[^<]*(?:access denied|attention required|just a moment|security check|robot check|are you a robot|captcha|request rejected|site currently not available)/i.test(body)
        || /(?:<form[^>]+id="challenge-form"|window\._cf_chl_opt|please verify you are (?:a )?human)/i.test(body)) fail('blocked')
      if(robots && /^\s*<(?:!doctype|html)/i.test(body)) fail('rules')
      return {body,noStore:/no-store|private/i.test(res.headers.get('cache-control')||'')}
    } catch(err) {
      if(controller.signal.aborted || err.code==='ETIMEDOUT') fail('timeout')
      if (err.code && err.message===err.code) throw err
      fail('unavailable')
    } finally {clearTimeout(stop)}
  }

  async function get(url,robots,delay=300) {
    const key=(robots?'r:':'p:')+url
    if(cache.has(key)) {
      if(cache.get(key).until>Date.now()) return cache.get(key).data
      expire(key)
    }
    if(pending.has(key)) return pending.get(key)
    const running=read(url,robots,delay).then(data=>{
      data.checked=Math.floor(Date.now()/1000)
      const size=(data.body?.length||0)*2+1024
      if (!data.noStore && size<9_100_000) {
        while(bytes+size>22_000_000 || cache.size>100) expire(cache.keys().next().value)
        cache.set(key,{size,until:Date.now()+180000,data})
        bytes+=size
      }
      return data
    }).finally(()=>pending.delete(key))
    pending.set(key,running)
    return running
  }

  return function session(home,signal) {
    const rules=new Map()
    let requests=0
    const end=Date.now()+23000
    function check() {
      if(signal?.aborted || Date.now()>end) fail('timeout')
      if(++requests>14) fail('limited')
    }
    async function policy(origin) {
      if (rules.has(origin)) return rules.get(origin)
      let link=origin+'/robots.txt'
      for(let n=0;n<=3;n++) {
        check()
        const file=await get(link,true)
        if (file.redirect) {link=file.redirect;continue}
        const rule=robotsParser(origin+'/robots.txt',file.body)
        rules.set(origin,rule)
        return rule
      }
      fail('redirect')
    }
    return async function visit(link) {
      let url=publicLink(link,home)
      if(!url) fail('invalid')
      for(let n=0;n<=3;n++) {
        const u=new URL(url)
        u.hash=''
        const rule=await policy(u.origin)
        if(!rule.isAllowed(u.href,agent)) fail('rules')
        const delay=Math.max(300,1000*(rule.getCrawlDelay(agent)||0))
        if(delay>4500) fail('limited')
        check()
        const page=await get(u.href,false,delay)
        if(!page.redirect) return {url:u.href,body:page.body,checked:page.checked}
        url=page.redirect
      }
      fail('redirect')
    }
  }
}

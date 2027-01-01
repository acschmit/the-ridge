const $ = s => document.querySelector(s)
const paths = {
  Feed:'M3 4h18v16H3z M7 8h4v4H7z M15 8h2 M15 12h2 M7 16h10',
  Saved:'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z',
  Sources:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16L21 21',
  refresh:'M20 9A8.4 8.4 0 1 0 20 15 M20 4V9H15',
  external:'M5 19L19 5 M7 5H19V17'
}
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`
const places = ['All areas','Morgan Park','Beverly Hills','Mount Greenwood','Blue Island']
const sources = [
 ['The Beverly Review','https://www.beverlyreview.net/','Local reporting and community news'],
 ['Patch','https://patch.com/illinois/beverly-mtgreenwood','Beverly and Mount Greenwood edition'],
 ['ABC7 Chicago','https://abc7chicago.com/','Neighborhood reporting across all four areas']
]
let page='Feed', area=places[0], feed, saved=[], timer, busy=false
try { saved=JSON.parse(localStorage.getItem('saved') || '[]') } catch {}
const fmt=(date,opts)=>new Date(date).toLocaleDateString('en-US',{timeZone:'America/Chicago',...opts})
const short=date=>fmt(date,{month:'short',day:'numeric',...(fmt(date,{year:'numeric'})!==fmt(Date.now(),{year:'numeric'})?{year:'numeric'}:{})})
function el(tag,cls='',text=''){
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  return n
}
function toast(msg){
  clearTimeout(timer)
  $('#toast').textContent=msg
  timer=setTimeout(()=>$('#toast').textContent='',2600)
}
function bookmark(btn,s){
  const on=saved.some(x=>x.url===s.url)
  btn.setAttribute('aria-pressed',on)
  btn.setAttribute('aria-label',(on?'Remove from saved':'Save story')+' — '+s.title)
  btn.innerHTML=icon('Saved')
  btn.onclick=()=>{
    saved=on?saved.filter(x=>x.url!==s.url):[s,...saved]
    try {
      localStorage.setItem('saved',JSON.stringify(saved))
      toast(on?'Removed from saved':'Story saved')
    } catch { toast('Storage unavailable. Changes last for this session.') }
    if(page==='Saved') render()
    else bookmark(btn,s)
  }
}
function story(s,lead=false){
  const card=el('article',lead?'lead':'row')
  const a=el('a')
  a.href=s.url
  a.target='_blank'
  a.rel='noopener noreferrer'
  const pic=el('img')
  pic.alt=''
  pic.loading=lead?'eager':'lazy'
  pic.referrerPolicy='no-referrer'
  pic.onerror=()=>pic.remove()
  if(s.image || /Dan Ryan Woods/i.test(s.title)){
    pic.src=s.image || 'woods.svg'
    a.append(pic)
  }
  const copy=el('div','copy')
  copy.append(el('div','label',s.areas.length<=2 && s.areas.length?s.areas.join(' · '):'Around the area'),
    el('h3','',s.title),el('div','meta',s.source+'  ·  '+short(s.date)))
  a.append(copy)
  const btn=el('button','save')
  bookmark(btn,s)
  card.append(a,btn)
  return card
}
function directory(c){
  c.className='directory'
  c.append(el('h1','','Sources'))
  for(const [name,url,desc] of sources){
    const link=el('a')
    link.href=url
    link.target='_blank'
    link.rel='noopener noreferrer'
    link.innerHTML=`<strong>${name}</strong>${icon('external')}<p>${desc}</p>`
    c.append(link)
  }
  c.append(el('h2','','About The Ridge'),el('p','','Area labels use publisher categories and place names in headlines and descriptions. Some stories may cover nearby communities. Full articles open at the publisher and may require a subscription.'),
    el('p','','Saved headlines stay on this device. Full articles require an internet connection.'))
  if(feed) c.append(el('p','','Feed checked '+fmt(feed.updated,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})+'.'))
  if(!matchMedia('(display-mode: standalone)').matches) c.append(el('h2','','Install on iPhone'),el('p','','Open this site in Safari, tap Share, choose Add to Home Screen, then tap Add.'))
}
function render(){
  $('#date').textContent=fmt(Date.now(),{weekday:'long',month:'long',day:'numeric',year:'numeric'})
  $('#places').hidden=page==='Sources'
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===page))
  document.querySelectorAll('#places button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===area))
  const c=$('#content')
  c.replaceChildren()
  c.className=''
  $('#status').textContent=!navigator.onLine?'Offline · Showing stored headlines':feed && Date.now()-Date.parse(feed.updated)>86400000?'Last feed check on '+short(feed.updated):feed?.failed.length?'Some sources could not refresh.':''
  if(page==='Sources') return directory(c)
  const term=$('input').value.trim().toLowerCase()
  const items=(page==='Saved'?saved:feed?.items||[]).filter(s=>
    (area===places[0]||s.areas.includes(area)) && [s.title,s.source,...s.areas].join(' ').toLowerCase().includes(term))
  if(!items.length){
    const msg=page==='Feed'&&!feed?(busy?'Loading local news…':'Could not load news. Tap refresh to retry.'):
      page==='Saved'&&!saved.length?'Tap the bookmark on a story to save it here.':'No matches. Try a different search or area.'
    c.append(el('p','empty',msg))
    return
  }
  const latest=el('section','latest')
  if(page==='Feed'&&!term){
    // Prefer a recent community event with artwork for the feature.
    const index=items.slice(0,8).findIndex(s=>
      (s.image || /dan ryan woods/i.test(s.title)) &&
      /activities|festival|concert|celebration|parade|exhibit|farmers market/i.test(s.title) &&
      Date.now()-Date.parse(s.date)<7*86400000)
    const featured=items.splice(Math.max(index,0),1)[0]
    const left=el('section','feature')
    left.append(el('h2','','In focus'),story(featured,true))
    c.append(left)
    if(!items.length)return
    c.className='columns'
  }
  latest.append(el('h2','',page==='Saved'?'Saved stories':term?'Search results':'Latest news'),...items.map(s=>story(s)))
  c.append(latest)
}
function navigate(next){
  page=next
  area=places[0]
  $('#places').scrollLeft=0
  $('#query').hidden=true
  $('input').value=''
  render()
  window.scrollTo(0,0)
}
for(const key of ['Feed','Saved','Sources']){
  const b=el('button')
  b.innerHTML=icon(key)+key
  b.onclick=()=>navigate(key)
  $('nav').append(b)
}
for(const name of places){
  const b=el('button','',name)
  b.onclick=()=>{
    area=name
    render()
    b.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  $('#places').append(b)
}
$('#home').onclick=()=>navigate('Feed')
$('#search').innerHTML=icon('search')
$('#refresh').innerHTML=icon('refresh')
$('#search').onclick=()=>{
  if(page==='Sources')navigate('Feed')
  $('#query').hidden=false
  $('input').focus()
}
$('#query button').onclick=()=>{
  $('input').value=''
  $('#query').hidden=true
  render()
}
$('input').oninput=render
async function update(manual=false){
  if(busy)return
  busy=true
  $('#refresh').disabled=true
  if(!feed)render()
  try{
    const res=await fetch('news.json',{cache:'no-store',signal:AbortSignal.timeout(12000)})
    if(!res.ok)throw Error()
    const next=await res.json()
    const changed=feed?.updated!==next.updated
    feed=next
    if(manual)toast(!navigator.onLine?'Showing stored headlines':changed?'Feed updated':'No new feed available')
  }catch{ toast('Unable to check for news') }
  finally{busy=false;$('#refresh').disabled=false;render()}
}
$('#refresh').onclick=()=>update(true)
window.addEventListener('online',()=>update())
window.addEventListener('offline',render)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()})
update()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')

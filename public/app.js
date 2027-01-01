const $ = s => document.querySelector(s)
const paths = {
  Events:'M3 5H21V21H3Z M7 3V7 M17 3V7 M3 10H21 M8 14H10 M14 14H16 M8 17H10',
  Openings:'M3 10L5 4H19L21 10Q19 15 15 11Q12 15 9 11Q5 15 3 10 M5 13V21H19V13 M10 21V16H14V21',
  Metra:'M5 16V6Q5 3 12 3Q19 3 19 6V16Q19 18 17 18H7Q5 18 5 16 M5 11H19 M12 4V11 M8 14H9 M15 14H16 M8 18L5 22 M16 18L19 22',
  Alerts:'M4 17Q6 14 6 10Q6 4 12 4Q18 4 18 10Q18 14 20 17Z M10 20Q12 22 14 20 M12 2V4',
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
 ['The Villager','https://bapa.org/the-villager/','Beverly Area Planning Association newspaper'],
 ['BAPA events','https://bapa.org/events/','Annual events in Beverly and Morgan Park'],
 ['Blue Island Chamber','https://blueislandchamber.org/meetings/','Festivals and community calendar'],
 ['Transit','https://transitapp.com/en/region/chicago/metra/commuter-rail-ri','Metra service notices for Rock Island and Metra Electric'],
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
const identity=s=>s.event?s.url+s.date+s.title:s.url
function bookmark(btn,s){
  const on=saved.some(x=>identity(x)===identity(s))
  btn.setAttribute('aria-pressed',on)
  btn.setAttribute('aria-label',(on?'Remove from saved':'Save story')+' — '+s.title)
  btn.innerHTML=icon('Saved')
  btn.onclick=()=>{
    saved=on?saved.filter(x=>identity(x)!==identity(s)):[s,...saved]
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
  if(s.event){
    const stamp=el('div','stamp',fmt(s.date,{month:'short'}))
    stamp.append(el('strong','',fmt(s.date,{day:'numeric'})))
    a.append(stamp)
  }
  if(s.image || /Dan Ryan Woods/i.test(s.title)){
    pic.src=s.image || 'woods.svg'
    a.append(pic)
  }
  const copy=el('div','copy')
  copy.append(el('div','label',s.areas.length<=2 && s.areas.length?s.areas.join(' · '):'Around the area'),
    el('h3','',s.title),el('div','meta',s.source+'  ·  '+(s.event?fmt(s.date,{weekday:'short',month:'short',day:'numeric',year:'numeric'}):short(s.date))))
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
  if(feed?.failed.length)c.append(el('p','','Could not update these sources on the last check — '+feed.failed.map(k=>k==='review'?'The Beverly Review':k).join(', ')+'. Earlier entries may still appear.'))
  if(feed) c.append(el('p','','Feed checked '+fmt(feed.updated,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})+'.'))
  if(!matchMedia('(display-mode: standalone)').matches) c.append(el('h2','','Install on iPhone'),el('p','','Open this site in Safari, tap Share, choose Add to Home Screen, then tap Add.'))
}
function render(){
  $('#date').textContent=fmt(Date.now(),{weekday:'long',month:'long',day:'numeric',year:'numeric'})
  $('#places').hidden=['Sources','Metra','Alerts'].includes(page)
  $('#bell').setAttribute('aria-pressed',page==='Alerts')
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===page))
  document.querySelectorAll('#places button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===area))
  const c=$('#content')
  c.replaceChildren()
  c.className=''
  $('#status').textContent=!navigator.onLine?'Offline · Showing stored headlines':feed && Date.now()-Date.parse(feed.updated)>86400000?'Last feed check on '+short(feed.updated):''
  if(page==='Sources') return directory(c)
  if(!feed&&page!=='Saved'&&page!=='Alerts'){
    c.append(el('p','empty',busy?'Loading local news…':'Could not load news. Tap refresh to retry.'))
    return
  }
  const term=$('input').value.trim().toLowerCase()
  if(page==='Metra')return railPage(c)
  if(page==='Alerts')return alertsPage(c)
  const pool=page==='Saved'?saved:page==='Events'?(feed?.events||[]).filter(s=>dateKey(s.date)>=dateKey(Date.now())):feed?.items||[]
  const items=pool.filter(s=>
    (area===places[0]||s.areas.includes(area)) && [s.title,s.source,...s.areas].join(' ').toLowerCase().includes(term))
  if(page==='Events'||page==='Openings'){
    c.className='special'
    if(page==='Events'){
      c.append(el('h2','','Events & festivals'),el('p','intro','Upcoming dates in Chicago time. Tap an event for details from the organizer.'))
      if(feed?.failed.some(k=>['BAPA','Blue Island Chamber'].includes(k)))c.append(el('p','intro','Some calendars could not refresh. Confirm dates with the organizer.'))
      section(c,'',items,'No upcoming events match this view.')
      const news=(feed?.items||[]).filter(s=>/festival|fest\b|parade|concert|fair\b|events|activities/i.test(s.title)&&
        (area===places[0]||s.areas.includes(area))&&s.title.toLowerCase().includes(term)&&Date.now()-Date.parse(s.date)<30*86400000)
      if(news.length)section(c,'Event coverage',news)
    }else{
      c.append(el('h2','','Restaurants & businesses'),el('p','intro','Opening announcements and local profiles. Dates show when stories were published.'))
      section(c,'Openings',items.filter(s=>s.opening),'No opening announcements match this view.')
      section(c,'Business spotlight',items.filter(s=>s.business&&!s.opening),'No profiles match this view.')
    }
    return
  }
  if(!items.length){
    const msg=page==='Saved'&&!saved.length?'Tap the bookmark on a story to save it here.':'No matches. Try a different search or area.'
    c.append(el('p','empty',msg))
    return
  }
  const latest=el('section','latest')
  if(page==='Feed'&&!term){
    // Prefer a recent community event with artwork for the feature.
    const index=items.slice(0,16).findIndex(s=>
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
function section(c,title,items,empty){
  const group=el('section','group')
  if(title)group.append(el('h2','',title))
  if(items.length)group.append(...items.map(s=>story(s)))
  else group.append(el('p','intro',empty))
  c.append(group)
}
const dateKey=d=>new Date(d).toLocaleDateString('sv-SE',{timeZone:'America/Chicago'})
function railPage(c){
  c.className='special'
  c.append(el('h2','','Metra service alerts'),el('p','intro','Line-wide notices via Transit. These snapshots may lag service changes. Check Metra before traveling.'))
  for(const [code,name] of [['RI','Rock Island'],['ME','Metra Electric']]){
    const box=el('section','line')
    const link=el('a','lineTitle',name+' ↗')
    link.href='https://metra.com/line/'+code
    link.target='_blank'
    link.rel='noopener noreferrer'
    box.append(link)
    const data=feed?.rail?.[code]
    if(data)box.append(el('p','meta','Checked '+fmt(data.checked,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})))
    if(!data||Date.now()-Date.parse(data.checked)>7200000||feed.failed.includes(code)){
      box.append(el('p','intro','Current notices unavailable. Tap the line name for Metra updates.'))
    }else{
      const notices=data.notices.filter(n=>!n.end||n.end*1000>Date.now())
      if(!notices.length)box.append(el('p','intro','No notices listed at last check.'))
      for(const n of notices){
        const detail=el('details')
        detail.append(el('summary','',n.title),el('p','intro',n.detail))
        box.append(detail)
      }
    }
    c.append(box)
  }
}
$('#sources').onclick=()=>navigate('Sources')
$('#bell').innerHTML=icon('Alerts')+'Alerts'
$('#bell').onclick=()=>navigate('Alerts')
for(const key of ['Feed','Events','Openings','Metra','Saved']){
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
  if(['Sources','Alerts','Metra'].includes(page))navigate('Feed')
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
    const fresh=feed&&next.items.find(s=>s.breaking&&Date.now()-Date.parse(s.date)<21600000&&!feed.items.some(old=>old.url===s.url))
    feed=next
    if(fresh&&!manual)toast('Breaking news · '+fresh.title)
    if(manual)toast(!navigator.onLine?'Showing stored headlines':changed?'Feed updated':'No new feed available')
  }catch{ toast('Unable to check for news') }
  finally{busy=false;$('#refresh').disabled=false;render()}
}
$('#refresh').onclick=()=>update(true)
window.addEventListener('online',()=>update())
window.addEventListener('offline',render)
document.addEventListener('visibilitychange',()=>{if(!document.hidden && page!=='Alerts')update()})
setInterval(()=>{if(!document.hidden && page!=='Alerts')update()},300000)
if(location.hash==='#alerts')page='Alerts'
update()
if('serviceWorker' in navigator){
  const registration=navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
  async function checkVersion(){
    if(!navigator.onLine || document.hidden)return
    try{await (await registration).update()}catch{/* Keep the offline version. */}
  }
  document.addEventListener('visibilitychange',checkVersion)
  window.addEventListener('online',checkVersion)
  $('#refresh').addEventListener('click',checkVersion)
  registration.catch(()=>toast('Offline access unavailable. Reopen while online.'))
}

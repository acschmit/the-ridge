// One private subscription for the repository owner. Its setup code stays in
// memory until copied or the app is closed. Never put it in a URL or log.
let setupCode=''
function alertsPage(c){
  c.className='special'
  c.append(el('h2','','Breaking news'),el('p','intro','The Ridge looks for urgent local headlines about fires, severe weather, missing people and other disruptions. Checks are scheduled every 15 minutes and may be delayed. For emergencies, use official alerts.'))
  const box=el('section','setup')
  c.append(box)
  const recent=(feed?.items||[]).filter(s=>s.breaking && Date.now()-Date.parse(s.date)<86400000)
  section(c,'Past 24 hours',recent,'No matching headlines in the last day.')
  if(!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)){
    box.append(el('p','intro','On iPhone, add The Ridge to your Home Screen from Safari, then open it from the new icon. Push requires iOS 16.4 or later.'))
    return
  }
  if(Notification.permission==='denied'){
    box.append(el('p','intro','Notifications are blocked. Allow notifications for The Ridge in Settings to continue.'))
    return
  }
  box.append(el('p','intro','Checking this device…'))
  navigator.serviceWorker.ready.then(async reg=>{
    const sub=await reg.pushManager.getSubscription()
    box.replaceChildren()
    if(sub){
      const stop=el('button','','Disconnect this device')
      stop.onclick=async()=>{
        try{
          if(!await sub.unsubscribe())throw Error()
          setupCode=''
          render()
          toast('Disconnected. Remove the GitHub secret too.')
        }catch{toast('Unable to disconnect. Try again online.')}
      }
      if(setupCode){
        const copy=el('button','','Copy private setup code')
        copy.onclick=async()=>{
          try{await navigator.clipboard.writeText(setupCode);copy.textContent='Copied'}
          catch{toast('Clipboard unavailable. Open the app securely and try again.')}
        }
        const instructions=el('ol')
        instructions.innerHTML='<li>Copy the code below. Keep it private.</li><li><a target="_blank" rel="noopener noreferrer" href="https://github.com/acschmit/the-ridge/settings/secrets/actions/new">Open GitHub Actions secrets ↗</a> and name the new repository secret <code>RIDGE_PUSH</code>. Paste the code into Secret and tap Add secret.</li><li><a target="_blank" rel="noopener noreferrer" href="https://github.com/acschmit/the-ridge/actions/workflows/pages.yml">Run the workflow ↗</a> with the test notification option checked. Delivery is confirmed when the test arrives.</li>'
        box.append(el('strong','','Finish setup in GitHub'),instructions,copy)
      }else{
        box.append(el('strong','','Device subscribed'),el('p','intro','Delivery requires the RIDGE_PUSH repository secret. If you missed setup or changed phones, disconnect and start again to get a new code.'))
      }
      box.append(stop,el('p','intro','Disconnecting stops delivery here. Also delete RIDGE_PUSH in GitHub to remove the old code.'))
    }else{
      const enable=el('button','','Set up notifications')
      box.append(el('strong','','iPhone notifications'),el('p','intro','For the repository owner. Allow notifications, then save a private code in GitHub Actions. Setup supports one device. Replacing the code switches delivery to this device.'),enable)
      enable.onclick=async()=>{
        enable.disabled=true
        try{
          if(await Notification.requestPermission()!=='granted')return render()
          const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
          const applicationServerKey=await crypto.subtle.exportKey('raw',pair.publicKey)
          const key=await crypto.subtle.exportKey('jwk',pair.privateKey)
          const subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey})
          setupCode=btoa(JSON.stringify({subscription,key:key.d}))
          render()
        }catch{enable.disabled=false;toast('Could not subscribe. Check permissions and connection.')}
      }
    }
  }).catch(()=>{box.textContent='Push setup unavailable. Reopen The Ridge while online.'})
}

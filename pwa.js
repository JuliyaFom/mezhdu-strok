const statusLine=document.querySelector('#offline')
let lastCheck=0
async function checkOffline(){
 const checkId=++lastCheck
 if(location.protocol==='file:'){
  statusLine.textContent='Локальный файл · Установка доступна через HTTPS'
  return
 }
 if(!navigator.serviceWorker){
  statusLine.textContent='Автономный режим недоступен в этом браузере'
  return
 }
 try{
  const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
  if(!reg.active)await new Promise((resolve,reject)=>{
   const worker=reg.installing||reg.waiting
   if(!worker)return reject()
   const check=()=>{
    if(worker.state==='activated')resolve()
    if(worker.state==='redundant')reject()
   }
   worker.addEventListener('statechange',check)
   check()
  })
  const channel=new MessageChannel()
  const ready=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(reject,8000)
   channel.port1.onmessage=e=>{clearTimeout(timeout);resolve(e.data)}
   reg.active.postMessage('status',[channel.port2])
  })
  if(!ready)throw Error()
  if(checkId===lastCheck)statusLine.textContent='Готово к работе без интернета'
 }catch{
  if(checkId===lastCheck)statusLine.textContent='Автономная версия не готова. Подключись к сети и открой приложение заново.'
 }
}
checkOffline()
window.addEventListener('online',checkOffline)
window.addEventListener('offline',checkOffline)

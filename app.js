const main = document.querySelector('main')
const nav = document.querySelector('nav')
const titles = ['Сегодня','Дневник','Моя библиотека','Настройки']
const icons = [
'M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M5 19L7 17M17 7L19 5M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0',
'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
'M3 4H7V20H3ZM7 6H11V20H7ZM13 5L17 4L21 19L17 20ZM3 8H7M7 16H11',
'M10 2H14L15 5L18 6L21 6L23 10L20 12L21 15L21 18L17 20L14 19L13 22H9L8 19L5 18L3 18L1 14L4 12L3 9L3 6L7 4L9 5ZM16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
'M20 16A10 10 0 0 1 8 3A10 10 0 1 0 20 16ZM17 3V9M14 6H20']
const icon = i => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[i]}"/></svg>`
let db,state,key,screen='0',shelf=[],mode,expanded=false,dirty=false
function adopt(next){
 state=next
 shelf=state.prefs.shelf
 mode=modes[state.prefs.mode]
}
function view(id){
 const entry=state.days[id], q=entry.snapshot
 const day=new Date(id+'T12:00:00').toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long',year:id===key?undefined:'numeric'})
 const author=escapeText(q.author),work=escapeText(q.work)
 return {...entry,author,work,day,quote:escapeText(q.text),by:author+' · «'+work+'»',
  reading:'<p>'+escapeText(entry.interpretationText)+'</p>'}
}
const verdicts = ['Сбылось','Частично сбылось','Вообще мимо','Не поняла, но красиво']
const modes = ['Всё вместе','Русская классика','Моя полка']
const themes = ['Без темы','Дела и работа','Деньги','Люди и отношения','Дорога и перемены','Выбор','Ожидание','Чувства и мысли','Повседневность','Абсурд и юмор','Надежда и радость']
const escapeText = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn = (action,label,cls='primary')=>`<button type="button" class="${cls}" data-action="${action}">${label}</button>`
const choices = (items,current)=>items.map(s=>`<label class="choice"><input required type="radio" name="choice" value="${s}" ${current===s?'checked':''} ${s===modes[2]&&!shelf.length?'disabled':''}>${s}</label>`).join('')
const corners = ['top:6px;left:6px','top:6px;right:6px;transform:scaleX(-1)','bottom:6px;right:6px;transform:rotate(180deg)','bottom:6px;left:6px;transform:scaleY(-1)'].map(style=>`<svg class="corner" style="${style}" aria-hidden="true" viewBox="0 0 52 52"><use href="#corner"/></svg>`).join('')
function today(){
 const {day,quote,author,work,verdict,reading,snapshot}=view(key)
 return `<div class="date">${day}</div><h1 class="question">Что день грядущий мне готовит?</h1>
 <article class="hero">${corners}<div class="ribbon" aria-hidden="true"></div>
 ${document.querySelector('#moon').innerHTML}
 ${snapshot.collection==='personal'?'<div class="tag">Моя полка</div>':''}
 <blockquote>${quote}</blockquote><div class="divider">✦</div>
 <div class="author">${author}</div><div class="work">«${work}»</div>
 <button class="primary" data-action="read" aria-expanded="${expanded}"><i>✧</i> ${expanded?'Свернуть толкование':'А если между строк?'} <i>✧</i></button>
 <aside ${expanded?'':'hidden'}>${reading}</aside></article>
 ${btn('result',icon(4)+(verdict?'Посмотреть итоги дня':'Подвести итоги дня'),'secondary')}`
}
const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim()
function searchBox(label){
 return `<input type="search" class="search" aria-label="${label}" placeholder="${label}">
 <p class="empty" role="status" hidden>Ничего не нашлось. Попробуй другое слово.</p>`
}
function filterCards(input){
 const terms=normalize(input.value).split(' ')
 const cards=main.querySelectorAll('article:not(.add)')
 for(const card of cards){
  const content=normalize([...card.querySelectorAll('small,h2,p,strong')].map(el=>el.textContent).join(' '))
  card.hidden=!terms.every(term=>content.includes(term))
 }
 main.querySelector('.empty').hidden=[...cards].some(card=>!card.hidden)
}
function diary(){
 if(!Object.keys(state.days).length)return '<article>Здесь появится твоя первая запись.</article>'
 return searchBox('Автор, книга, цитата или заметка')+Object.keys(state.days).sort().reverse().map(id=>{
 const {day,quote,by,verdict,note}=view(id)
 return `<article><small>${day}</small><h2>${quote}</h2><p>${by}</p><strong>${verdict||'Итоги ещё не подведены'}</strong><p>${escapeText(note)}</p>${btn('result:'+id,'Открыть запись')}</article>`
 }).join('')
}
function result(id=key){
 const {day,quote,by,verdict,note,reading}=view(id)
 return `<article><small>${day}</small><h2>${quote}</h2><p>${by}</p><details><summary>Толкование</summary>${reading}</details>
 <form id="evening" data-key="${id}"><p><b>Ну что, книга была права?</b></p>${choices(verdicts,verdict)}
 <label>Что запомнилось сегодня?<textarea name="note" placeholder="Можно оставить пустым">${escapeText(note)}</textarea></label>
 <button class="primary">Сохранить в дневник</button>${btn('1','К дневнику','link')}</form></article>`
}
function library(personal){
 return `<div class="tabs"><button data-action="2" aria-pressed="${!personal}">Русская классика</button><button data-action="shelf" aria-pressed="${personal}">Моя полка</button></div>`+
 (personal?`<article class="add">${shelf.length?'':'<p>Здесь найдётся место для твоих любимых строк.</p>'}${btn('edit','＋ Добавить цитату')}</article>`+
 (shelf.length?searchBox('Автор, книга или цитата'):'')+
 shelf.map(q=>`<article><h2>${escapeText(q.text)}</h2><p>${escapeText(q.author)} · ${escapeText(q.work)}</p><small>${escapeText([q.theme,q.page].filter(Boolean).join(' · '))}</small>${btn('edit:'+q.id,'Изменить','link')}${btn('delete:'+q.id,'Удалить','link')}</article>`).join(''):
 searchBox('Автор или название книги')+catalog.books.map(b=>`<article><h2>${escapeText(b.work)}</h2><p>${escapeText(b.author)}</p>
 <small>Цитат — ${b.count}</small><details><summary>Об издании</summary>
 <p>${escapeText(b.edition)}</p><a href="${b.url}" target="_blank" rel="noopener noreferrer">Викитека · текст</a>
 <small>Участники Викитеки · CC BY-SA 4.0 · ${b.retrieved}</small></details></article>`).join(''))
}
function edit(id){
 const q=shelf.find(item=>item.id===id)||{}
 return `<article><form id="book" data-id="${id??''}">
 <label>Текст цитаты<textarea name="text" required>${escapeText(q.text||'')}</textarea></label>
 ${[['author','Автор'],['work','Название книги'],['page','Страница или издание (необязательно)']].map(([key,title])=>`<label>${title}<input name="${key}" value="${escapeText(q[key]||'')}" ${key==='page'?'':'required'}></label>`).join('')}
 <label>Тема<select name="theme">${themes.map(t=>`<option ${q.theme===t?'selected':''}>${t}</option>`).join('')}</select></label>
 <button class="primary">Сохранить на полке</button>${btn('shelf','Отмена','link')}</form></article>`
}
function settings(){
 return `<article><h2>Источник предсказаний</h2><small>Изменения вступят в силу со следующего литературного дня.</small>${choices(modes,mode)}
 ${shelf.length?'':'<small>Чтобы выбрать «Моя полка», сначала добавь свою цитату.</small>'}</article>
 <article><h2>Резервная копия</h2><p>Дневник, личные цитаты, настройки и история сохранятся в одном файле JSON. Файл не зашифрован. Храни его в надёжном месте.</p>
 ${btn('export','Экспорт данных')}${btn('import','Восстановить из файла','link')}
 <input hidden id="restore" type="file" accept=".json,application/json">
 <small role="status" id="backup-status"></small></article>
 <article><h2>Хранение на устройстве</h2><p>Очистка данных браузера удалит записи. Даже при защите от автоматической очистки делай копии.</p>
 ${navigator.storage?.persist?btn('persist','Запросить защиту от очистки','link'):''}<small id="storage-status" role="status"></small></article>
 <article><details><summary>Установить на Android</summary><p>Открой HTTPS-адрес в Chrome. В меню ⋮ выбери «Установить приложение» или «Установить и создать ярлык» → «Установить». Запусти с иконки и дождись сообщения «Готово к работе без интернета».</p></details><p>«Между строк» — литературная игра. Толкования придуманы для развлечения.</p><small>Фрагменты из русской Викитеки. Изменены только пробелы. Издания указаны в библиотеке. <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></small></article>`
}
function show(action){
 if(dirty&&!confirm('Уйти без сохранения изменений?'))return
 dirty=false
 screen=action
 const [page,id]=action.split(':')
 const tab=({result:1,shelf:2,edit:2})[page]??Number(page)
 const title=page==='result'?'Итоги дня':page==='edit'?(id?'Изменить цитату':'Добавить цитату'):titles[tab]
 nav.innerHTML=titles.map((t,i)=>`<button data-action="${i}" ${tab===i?'aria-current="page"':''}>${icon(i)}${t}</button>`).join('')
 main.innerHTML=(tab?'<h1>'+title+'</h1>':'')+({0:today,1:diary,2:()=>library(false),3:settings,result:()=>result(id),shelf:()=>library(true),edit:()=>edit(id)})[page]()
 window.scrollTo(0,0)
}
document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-action]')
 if(!button)return
 const action=button.dataset.action
 if(action==='import')return document.querySelector('#restore').click()
 if(action==='persist'){
  const status=document.querySelector('#storage-status')
  const ok=await navigator.storage.persist().catch(()=>false)
  status.textContent=ok?'Браузер защитил данные от автоматической очистки.':'Браузер не предоставил защиту. Регулярно делай копии.'
  return
 }
 if(action==='export'){
  const status=document.querySelector('#backup-status')
  try{
   const text=await encodeBackup(await transact(db,()=>false))
   await decodeBackup(text)
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
   link.download='mezhdu-strok-'+dayKey()+'.backup.json'
   document.body.append(link)
   link.click()
   link.remove()
   setTimeout(()=>URL.revokeObjectURL(link.href),60000)
   status.textContent='Копия подготовлена. Проверь загрузки браузера.'
  }catch{status.textContent='Не удалось подготовить копию. Данные не изменены.'}
  return
 }
 if(action==='retry')return location.reload()
 if(action==='read'){
  expanded=!expanded
  button.setAttribute('aria-expanded',expanded)
  button.innerHTML='<i>✧</i> '+(expanded?'Свернуть толкование':'А если между строк?')+' <i>✧</i>'
  const aside=main.querySelector('aside')
  aside.hidden=!expanded
  if(expanded)aside.scrollIntoView({block:'nearest'})
 }else if(action.startsWith('delete:')){
  if(!confirm('Удалить цитату с полки?'))return
  const id=action.split(':')[1]
  if(shelf.length===1&&mode===modes[2])return alert('Сначала добавь другую цитату или переключись на классику в настройках.')
  await change(s=>{
   s.prefs.shelf=s.prefs.shelf.filter(q=>q.id!==id)
  },'shelf')
 }else show(action)
})
main.onchange=async e=>{
 if(e.target.id!=='restore')return
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 const status=document.querySelector('#backup-status')
 status.textContent='Проверяем файл…'
 try{
  const restored=await restoreBackup(db,await file.text(),incoming=>
   status.isConnected&&confirm('В копии записей дневника — '+Object.keys(incoming.days).length+', личных цитат — '+incoming.prefs.shelf.length+'.\n\nЗаменить все текущие записи, полку, настройки и историю? Это действие нельзя отменить.'))
  if(restored){
   alert('Данные восстановлены. Обнови другие открытые вкладки приложения.')
   location.reload()
  }else status.textContent='Восстановление отменено.'
 }catch{status.textContent='Не удалось восстановить копию. Проверь файл, версию и свободное место. Текущие записи сохранены.'}
}
main.oninput=e=>{
 if(e.target.type==='search')filterCards(e.target)
 else if(e.target.form)dirty=true
 else if(e.target.name==='choice'){
  const selection=modes.indexOf(e.target.value)
  change(s=>{s.prefs.mode=selection},'3')
 }
}
let saving=false
async function change(update,next){
 if(saving)return
 saving=true
 main.inert=nav.inert=true
 try{
  adopt(await transact(db,s=>{
   update(s)
   if(s.prefs.mode===2&&!s.prefs.shelf.length)throw Error('empty')
   return true
  }))
 }catch(error){
  alert(error?.name==='QuotaExceededError'?'Не хватает места. Освободи место на устройстве, сохранив данные сайта, и повтори попытку.':'Не удалось сохранить. Проверь свободное место и доступ к хранилищу. Если полка пуста, выбери классику.')
  if(screen==='3')show('3')
  return
 }finally{
  saving=false
  main.inert=nav.inert=false
 }
 dirty=false
 show(next)
}
main.onsubmit=e=>{
 e.preventDefault()
 const form=e.target
 const data=Object.fromEntries(new FormData(form))
 if(form.id==='evening'){
  change(s=>Object.assign(s.days[form.dataset.key],{verdict:data.choice,note:data.note,updatedAt:new Date().toISOString()}),'1')
 }else{
  if(![data.text,data.author,data.work].every(s=>s.trim()))return alert('Заполни текст цитаты, автора и название книги.')
  const id=form.dataset.id
  if(shelf.some(q=>q.id!==id&&normalize(q.text)===normalize(data.text))&&!confirm('Похожая цитата уже есть. Сохранить ещё раз?'))return
  const old=shelf.find(q=>q.id===id)
  if(id&&!old)return alert('Цитата уже удалена. Текст можно скопировать и добавить заново.')
  data.createdAt=old?.createdAt||new Date().toISOString()
  data.id=old?.id||crypto.randomUUID()
  data.themeId=catalog.interpretations.themes.find(t=>t.label===data.theme).id
  change(s=>{
    if(old){
     const index=s.prefs.shelf.findIndex(q=>q.id===old.id)
     if(index<0)throw Error('deleted')
     s.prefs.shelf[index]=data
    }else s.prefs.shelf.push(data)
  },'shelf')
 }
}
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
let checking=false
async function refresh(){
 if(checking||document.hidden||key===dayKey())return
 checking=true
 try{
  if(typeof catalog==='undefined'||!catalog.books.length||!catalog.interpretations.templates.length)throw Error('catalog')
  db??=await openOracle()
  const next=dayKey()
  adopt(await ensureDay(db,next,catalog))
  key=next
  expanded=false
  if(screen==='0'||screen==='1')show(screen)
 }catch{
  if(!dirty){
   nav.innerHTML=''
   main.innerHTML='<article>Не удалось открыть библиотеку или сохранить предсказание. Проверь файлы приложения и доступ к хранилищу.'+btn('retry','Попробовать снова')+'</article>'
   screen='0'
  }
 }finally{checking=false}
}
function schedule(){
 const now=new Date(),boundary=new Date(now)
 boundary.setHours(4,0,0,0)
 if(boundary<=now)boundary.setDate(boundary.getDate()+1)
 setTimeout(()=>{refresh();schedule()},Math.min(30000,boundary-now))
}
document.addEventListener('visibilitychange',refresh)
window.addEventListener('pageshow',refresh)
window.addEventListener('focus',refresh)
schedule()
refresh()

// Копия содержит только личные данные и снимки, без встроенного каталога.
async function checksum(value){
 const bytes=new TextEncoder().encode(JSON.stringify(value))
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
async function encodeBackup(s){
 const data={schemaVersion:1,exportedAt:new Date().toISOString(),settings:{mode:s.prefs.mode},
  personalQuotes:s.prefs.shelf,dailyEntries:Object.values(s.days),usageHistory:s.history}
 return JSON.stringify({...data,checksum:await checksum(data)},null,2)
}
async function decodeBackup(text){
 const {checksum:hash,...data}=JSON.parse(text)
 const requireValid=ok=>{if(!ok)throw Error('invalid backup')}
 requireValid(data.schemaVersion===1&&hash===await checksum(data))
 const {settings,personalQuotes:shelf,dailyEntries:entries,usageHistory:history}=data
 const str=x=>typeof x==='string'
 const filled=x=>str(x)&&!!x.trim()
 const stamp=x=>filled(x)&&new Date(x).toISOString()===x
 const quote=q=>q&&[q.author,q.work,q.text].every(filled)
 const unique=list=>Array.isArray(list)&&new Set(list).size===list.length
 const safeId=x=>filled(x)&&/^[a-zA-Z0-9_-]+$/.test(x)
 requireValid(stamp(data.exportedAt)&&[0,1,2].includes(settings.mode))
 requireValid(Array.isArray(shelf)&&unique(shelf.map(q=>q.id))&&(settings.mode!==2||shelf.length))
 for(const q of shelf){
  requireValid(quote(q)&&safeId(q.id)&&str(q.page)&&(!('createdAt' in q)||stamp(q.createdAt)))
  requireValid(catalog.interpretations.themes.some(t=>t.id===q.themeId&&t.label===q.theme))
 }
 requireValid(Array.isArray(entries)&&entries.length&&unique(entries.map(e=>e.dayKey)))
 const days={}
 for(const e of entries){
  const k=e.dayKey
  requireValid(str(k)&&/^\d{4}-\d\d-\d\d$/.test(k)&&new Date(k+'T12:00Z').toISOString().slice(0,10)===k)
  requireValid(stamp(e.createdAt)&&(!('updatedAt' in e)||stamp(e.updatedAt))&&str(e.note))
  requireValid(['','Сбылось','Частично сбылось','Вообще мимо','Не поняла, но красиво'].includes(e.verdict))
  requireValid(safeId(e.quoteId)&&safeId(e.interpretationId)&&filled(e.interpretationText)&&quote(e.snapshot))
  const q=e.snapshot
  requireValid(q.collection==='personal'?q.id===e.quoteId:
   q.collection==='classics'&&safeId(q.sourceId)&&filled(q.url)&&q.url.startsWith('https://ru.wikisource.org/'))
  days[k]=e
 }
 requireValid(unique(history.used)&&history.used.every(filled)&&filled(history.last)&&history.used.includes(history.last))
 requireValid(Array.isArray(history.comments)&&history.comments.length>0&&history.comments.length<=14&&history.comments.every(safeId))
 return {days,prefs:{mode:settings.mode,shelf},history}
}
async function restoreBackup(database,text,approve){
 const incoming=await decodeBackup(text)
 if(!approve(incoming))return false
 await transact(database,current=>{
  Object.assign(current,incoming)
  return true
 })
 return true
}

function dayKey(now=new Date()){
  const d=new Date(now)
  const early=d.getHours()<4
  d.setHours(12,0,0,0)
  if(early)d.setDate(d.getDate()-1)
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')
}

const keywords={
 money:/деньг|рубл|монет|кошел[её]к|копеек/,
 work:/работ|служб|начальник|совещани/,
 waiting:/ожида|дожда|ждал|ждать|терпени/,
 journey:/поездк|путешеств|дорог[ауеой]|уеха|отъезд|вокзал/,
 choice:/выбор|решить|решени|сомнева/,
 feelings:/волнени|тревог|чувств|груст|душе/,
 relationships:/любов|влюбл|дружб|свидани|друзья/,
 everyday:/завтрак|обед|ужин|кухн|самовар|кофе/,
 humor:/смешн|нелеп|забавн/,
 hope:/надежд|радост|счасть/
}
function classify(text){
  const found=Object.keys(keywords).filter(k=>keywords[k].test(text.toLowerCase()))
  return found.length===1?found[0]:'neutral'
}
const randomItem=list=>list[Math.floor(Math.random()*list.length)]
function interpret(theme,templates,history){
  const recent=history.slice(-14).reverse()
  const matching=templates.filter(t=>t.theme===theme)
  const fallback=templates.filter(t=>t.theme==='neutral')
  for(const pool of [matching,fallback]){
    const fresh=pool.filter(t=>!recent.includes(t.id))
    if(fresh.length)return randomItem(fresh)
  }
  return matching.concat(fallback).sort((a,b)=>recent.indexOf(b.id)-recent.indexOf(a.id))[0]
}
function selectDaily(key,books,prefs,history,templates){
  const groups=[]
  if(prefs.mode!==2)groups.push(books)
  if(prefs.mode!==1&&prefs.shelf.length){
    const map=new Map()
    for(const q of prefs.shelf){
      const id=JSON.stringify([q.author.trim(),q.work.trim()]).toLowerCase()
      if(!map.has(id))map.set(id,{personal:true,quotes:[]})
      map.get(id).quotes.push(q)
    }
    groups.push([...map.values()])
  }
  const used=new Set(history.used)
  const filter=accept=>groups.map(group=>group.map(book=>({
    book,quotes:book.quotes.filter(accept)
  })).filter(b=>b.quotes.length)).filter(g=>g.length)
  let pool=filter(q=>!used.has(q.text))
  if(!pool.length){
    for(const group of groups)for(const b of group)for(const q of b.quotes)used.delete(q.text)
    pool=filter(q=>q.text!==history.last)
    if(!pool.length)pool=filter(()=>true)
  }
  if(!pool.length)throw Error(prefs.mode===2?'Полка пуста. Добавь цитату или выбери классику.':'Библиотека не загрузилась.')
  const {book,quotes}=randomItem(randomItem(pool))
  const q=randomItem(quotes)
  const theme=book.personal?q.themeId:classify(q.text)
  const t=interpret(theme,templates,history.comments)
  const snapshot=book.personal?{...q,collection:'personal'}:
    {text:q.text,author:book.author,work:book.work,sourceId:book.id,url:book.url,collection:'classics'}
  used.add(q.text)
  history.used=[...used]
  history.last=q.text
  history.comments=[...history.comments.slice(-13),t.id]
  return {dayKey:key,quoteId:q.id,snapshot,interpretationId:t.id,interpretationText:t.text,
    createdAt:new Date().toISOString(),verdict:'',note:''}
}

// Чтение, выбор и запись проходят под одной блокировкой IndexedDB.
function openOracle(name='mezhdu-strok-v1'){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,1)
    req.onupgradeneeded=()=>req.result.createObjectStore('journal')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}
function transact(db,update){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('journal','readwrite')
    const store=tx.objectStore('journal')
    const req=store.get('state')
    let state,reason
    tx.oncomplete=()=>resolve(state)
    tx.onabort=()=>reject(reason||tx.error)
    req.onsuccess=()=>{
      try{
        state=req.result||{days:{},prefs:{mode:0,shelf:[]},history:{used:[],comments:[]}}
        if(update(state))store.put(state,'state')
      }catch(err){reason=err;tx.abort()}
    }
  })
}
function ensureDay(db,key,data){
  return transact(db,state=>{
    if(state.days[key])return false
    state.days[key]=selectDaily(key,data.books,state.prefs,state.history,data.interpretations.templates)
    return true
  })
}

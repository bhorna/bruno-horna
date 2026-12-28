'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
document.addEventListener('pointerdown',()=>{document.documentElement.dataset.input='pointer'},true)
document.addEventListener('keydown',()=>{document.documentElement.dataset.input='keyboard'},true)
const doc=document.documentElement, pref=window.matchMedia('(prefers-reduced-motion: reduce)')
const params=new URLSearchParams(location.search)
const editor=params.get('preview')==='1' && parent!==window
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k])
const esc=escapeHTML
function read(k,fallback){try{return localStorage.getItem('bruno:'+k)||fallback}catch{return fallback}}
function remember(k,v){try{localStorage.setItem('bruno:'+k,v)}catch{}}
const publicUrl='https://bruno-horna-agenda.proud-field-9757.chatgpt.site/api/public'
const publicCache='publicacion'
const emptyPhoto='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
let published=false
function address(value,photo=false){
 const val=String(value||'').trim()
 if(photo&&val==='assets/img6.webp')return val
 if(photo&&!published&&(/^assets\/[\w/.+@-]+$/i.test(val)||/^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(val)))return esc(val)
 if(!photo&&/^#[a-z0-9-]+$/i.test(val))return esc(val)
 try{const u=new URL(val);if(u.protocol==='https:'||(!published&&u.protocol==='http:'))return esc(u.href)}catch{}
 return photo?(published?emptyPhoto:'assets/img4.webp'):'#contacto'
}
const exterior='target="_blank" rel="noopener noreferrer"'
const icon=(id,z=22,w=1.9)=>`<svg aria-hidden="true" width="${z}" height="${z}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${glyphs[id]||''}</svg>`
const button=(act,label,ic,cl='icono',size=22)=>`<button type="button" class="${cl}" data-act="${act}" aria-label="${label}" title="${label}">${icon(ic,size)}</button>`
const external=(href,label,ic)=>`<a class="icono" href="${href}" ${exterior} aria-label="${label}" title="${label}">${icon(ic,23)}</a>`
const fmt=new Intl.DateTimeFormat('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
const day=s=>new Date(s+'T12:00:00Z')
const month=s=>['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'][day(s).getUTCMonth()]
const fullDate=e=>fmt.format(day(e.date))+(e.end&&e.end!==e.date?' al '+fmt.format(day(e.end)):'')
const locationText=e=>[e.venue,e.city,e.province!==e.city?e.province:''].filter(Boolean).join(' · ')
const navItems=[['eventos','Eventos','Ticket'],['links','Mis links','Link2'],['redes','Redes','Layers'],['contacto','Contacto','AtSign']]
const designList=[['club','Club','LayoutGrid'],['cartelera','Cartelera','Layers'],['panorama','Panorama','PanelTop']]
const themeList=[['auto','Sistema','Monitor'],['light','Claro','Sun'],['dark','Oscuro','Moon']]
let theme=read('tema','auto')
let model=window.BRUNO, events=[],featured=[],upcoming=[],links=[],profiles={},email='',design
const designKey=()=>published?'design:publicado:'+model.profile.design:'design'
const isDemo=()=>!published&&model.demo
let saved=[]
try{const x=JSON.parse(read('guardados','[]'));if(Array.isArray(x)) saved=x}catch{}
const modal=$('#ventana'), detail=$('#ficha')
// El reproductor queda montado cuando se redibujan la agenda y las redes.
const home=$('#agenda')
const profileName=s=>String(s||'').trim().replace(/^@/,'').replace(/[^\w.-]/g,'')
const now=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const picture=(src,alt='',lazy=true)=>`<img src="${address(src,true)}" alt="${esc(alt)}" ${lazy?'loading="lazy"':''} decoding="async" draggable="false">`
function dateBlock(e){
 const long=e.end&&e.end!==e.date
 return `<time class="fecha ${long?'larga':''}" datetime="${esc(e.date)}" aria-label="${esc(fullDate(e))}"><b>${Number(e.date.slice(-2))}${long?'–'+Number(e.end.slice(-2)):''}</b><small>${month(e.date)}${long&&month(e.end)!==month(e.date)?' / '+month(e.end):''}</small></time>`
}
function ticket(e){
 return e.url?`<a class="boton" ${exterior} href="${address(e.url)}" aria-label="Comprar entradas para ${esc(e.title)}">Comprar ${icon('ArrowUpRight',17,2.2)}</a>`:''
}
const heart=e=>`<button class="corazon" data-save="${esc(e.id)}" type="button" aria-pressed="${saved.includes(e.id)}" aria-label="Guardar ${esc(e.title)}">${icon('Heart',20)}</button>`
const zone=e=>`<button class="clickzona" data-detail="${esc(e.id)}" aria-label="Ver ${esc(e.title)}, ${esc(fullDate(e))}"></button>`
function hero(e,i){
 const gallery=design==='cartelera'
 return `<article><div class="caratula">${picture(gallery?(e.image||e.cover):(e.cover||e.image),'',i>2)}${gallery?'':dateBlock(e)}
  <div class="hero-info">${gallery?dateBlock(e):''}<div><h3>${esc(e.title)}</h3>
  <div class="lugar">${icon('MapPin',15,2)}<span>${esc(e.city||e.venue||fullDate(e))}</span></div></div></div>
  ${zone(e)}${ticket(e)}</div></article>`
}
function upcomingCard(e){
 return `<article class="futura"><div class="poster">${picture(e.image||e.cover,'Flyer de '+e.title)}</div>
  <div class="linea">${dateBlock(e)}<div><h3>${esc(e.title)}</h3><div class="lugar">${esc(e.venue)}<span>${esc([e.city,e.province===e.city?'':e.province].filter(Boolean).join(', '))}</span></div></div></div>
  ${zone(e)}${heart(e)}</article>`
}
function linkCard(l){
 const href=address(l.url)
 return `<a class="media" href="${href}" ${href.startsWith('#')?'':exterior}>${picture(l.image)}<span>${esc(l.title)}${icon('ArrowUpRight',23)}</span></a>`
}
function channelBanner(){
 const channel=model.channel||{}
 const href=address(channel.url)
 const ready=href.startsWith('https://')
 if(!ready&&!editor&&!isDemo())return ''
 const fallback=!channel.image||channel.image==='assets/img6.webp'
 const label='Sumate a mi canal de difusión'
 const action=`Hacé click acá ${icon('ArrowUpRight',17,2.2)}`
 return `<section id="canal" class="limite" aria-labelledby="canal-titulo">
  <div class="invitacion${fallback?' foto-club':''}">
   ${channel.image||fallback?picture(channel.image||'assets/img6.webp','',false):''}
   <h2 id="canal-titulo">${label}</h2>
   ${ready?`<a class="canal-cta" href="${href}" ${exterior} aria-label="${label}">${action}</a>`:
     `<button type="button" class="canal-cta" data-act="channel-preview">${action}</button>`}
  </div></section>`
}
function postCard({post,type},i){
 return `<a class="media post ${type}" href="${address(post.url)}" ${exterior} aria-label="Abrir publicación ${i+1} en ${profiles[type].name}">${picture(post.image)}</a>`
}
function rail(id,title,kind,items,more='',after='',before=''){
 const titleTag=id==='eventos'?'h1':'h2'
 const empty=id==='links'?'Pronto, nuevos links.':'Pronto, nuevas fechas.'
 return `<section id="${id}" aria-labelledby="${id}-titulo">
  <div class="fila limite"><${titleTag} class="titulo" id="${id}-titulo">${title}</${titleTag}>
  <div class="controles">${more}<div class="flechas">${button('prev','Anterior · '+title,'ArrowLeft','round',19)}${button('next','Siguiente · '+title,'ArrowRight','round',19)}</div></div></div>
  ${before}${items?`<div class="pista ${kind}" tabindex="0" role="region" aria-label="${title}" aria-roledescription="carrusel">${items}</div>`:`<div class="limite vacio">${empty}</div>`}${after}</section>`
}
let posts=[],selectedNetwork='instagram'
const autoplay={
 eventos:{act:'featured-autoplay',delay:5000,reverse:true,play:'Reproducir eventos recomendados',pause:'Pausar eventos recomendados'},
 redes:{act:'autoplay',delay:4000,play:'Reproducir posts',pause:'Pausar avance'}
}
const pausedRails=new Set(pref.matches?Object.keys(autoplay):[])
function autoplayButton(id){
 const {act,play,pause}=autoplay[id]
 const paused=pausedRails.has(id)
 return button(act,paused?play:pause,paused?'Play':'Pause','round',17)
}
const socialHandles={instagram:'brunohorna',tiktok:'bruhorna'}
const socialEndpoint=new URL('/api/social',publicUrl)
const postLimit=6
let socialFeeds={}
function validSocial(type,feed){
 if(feed?.handle!==socialHandles[type]||!Number.isFinite(feed.checked)||!Array.isArray(feed.posts)||feed.posts.length>postLimit)return false
 const path=type==='instagram'?/^https:\/\/www\.instagram\.com\/(?:reel|p)\/([a-zA-Z0-9_-]{6,24})\/$/:/^https:\/\/www\.tiktok\.com\/@bruhorna\/video\/(\d{18,20})$/
 return feed.posts.every(post=>{
  const id=post?.url?.match?.(path)?.[1]
  return id&&post.image===socialEndpoint.origin+'/social/'+type+'/'+id
 })
}
function updateSocial(data){
 let changed=false
 for(const type of Object.keys(socialHandles)){
  const feed=data?.[type]
  if(!validSocial(type,feed))continue
  if(!socialFeeds[type]||JSON.stringify(feed.posts)!==JSON.stringify(socialFeeds[type].posts))changed=true
  socialFeeds[type]=feed
 }
 return changed
}
try{updateSocial(JSON.parse(read('ultimos-posts','{}')))}catch{}
async function syncSocial(){
 const ctrl=new AbortController()
 const timeout=setTimeout(()=>ctrl.abort(),16000)
 try{
  const res=await fetch(socialEndpoint,{credentials:'omit',signal:ctrl.signal})
  if(!res.ok)return
  const changed=updateSocial(await res.json())
  remember('ultimos-posts',JSON.stringify(socialFeeds))
  if(changed&&$('#redes')){
   const keepSocial=location.hash==='#redes'&&$('#redes').getBoundingClientRect().top<innerHeight
   const old=$('#redes .pista')
   if(old)ro?.unobserve(old)
   $('#publicaciones').innerHTML=socialSection()
   const track=$('#redes .pista')
   if(track){wireRail(track);setupAutoplay('redes')}
   if(keepSocial)$('#redes').scrollIntoView({block:'start',behavior:'instant'})
   else if(location.hash==='#contacto'&&$('#contacto').getBoundingClientRect().top<innerHeight)$('#contacto').scrollIntoView({behavior:'instant'})
   updateNav()
  }
 }catch{/* Sin conexión se conserva la última lectura válida de cada perfil. */}
 finally{clearTimeout(timeout)}
}
function getPosts(){
 const result=[]
 for(const type of Object.keys(socialHandles)){
  const handle=profileName(model.profile[type]).toLowerCase()
  const pinned=isDemo()?[]:model[type]||[]
  const local=[...(window.BRUNO_FEED?.[type]||[])].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
  const recent=handle===socialHandles[type]?(socialFeeds[type]?.posts??local):[]
  const seen=new Set()
  for(const post of [...pinned,...recent]){
   if(!post?.url||!post.image)continue
   const key=post.url.split(/[?#]/)[0].replace(/\/$/,'').replace('/reel/','/p/')
   if(seen.has(key))continue
   seen.add(key)
   result.push({post,type})
   if(seen.size===postLimit)break
  }
 }
 return result
}
function postList(){
 return posts.filter(x=>x.type===selectedNetwork).map(postCard).join('')
}
function socialSection(){
 posts=getPosts()
 const types=Object.keys(profiles).filter(type=>posts.some(p=>p.type===type))
 if(!types.includes(selectedNetwork))selectedNetwork=types[0]||'instagram'
 const handles=Object.values(profiles).filter(p=>p.handle.length>1).map(p=>`<a href="${p.url}" ${exterior}>${icon(p.name,17)}${esc(p.handle)}${icon('ArrowUpRight',14)}</a>`).join('')
 const profilesLine=`<div class="limite cuentas">${handles}</div>`
 if(!posts.length)return `<section id="redes" aria-labelledby="redes-titulo"><div class="fila limite"><h2 class="titulo" id="redes-titulo">Redes</h2></div>${profilesLine}</section>`
 const tabs=`<div class="limite redes-filtros" role="group" aria-label="Filtrar publicaciones">${types.map(type=>`<button type="button" class="chip" data-network="${type}" aria-pressed="${selectedNetwork===type}">${icon(profiles[type].name,16)}${profiles[type].name}</button>`).join('')}</div>`
 return rail('redes','Últimos posts','social',postList(),autoplayButton('redes'),profilesLine,tabs)
}
function setupAutoplay(id){
 const section=$('#'+id)
 const track=section.querySelector('.pista')
 if(!track)return
 const {act,delay,reverse,play,pause:pauseLabel}=autoplay[id]
 const btn=section.querySelector(`[data-act="${act}"]`)
 const renderSignal=signal.signal
 const opts={signal:renderSignal}
 let visible=false,hover=false,timer,direction=1
 const overflow=()=>track.scrollWidth-track.clientWidth
 const atEnd=()=>track.scrollLeft>=overflow()-2
 const canRun=()=>visible&&!hover&&!pausedRails.has(id)&&!document.hidden&&overflow()>2&&(reverse||!atEnd())
 function syncButton(){
  const replay=!reverse&&atEnd()
  const paused=pausedRails.has(id)||replay
  const label=replay?'Volver al inicio de los posts':paused?play:pauseLabel
  btn.hidden=overflow()<=2
  btn.dataset.state=paused?'paused':'playing'
  if(btn.title===label)return
  btn.title=label
  btn.setAttribute('aria-label',label)
  btn.innerHTML=icon(replay?'RotateCcw':paused?'Play':'Pause',17)
 }
 function schedule(){
  if(renderSignal.aborted)return
  clearTimeout(timer)
  syncButton()
  if(!canRun())return
  timer=setTimeout(()=>{
   if(canRun()&&!modal.open&&!detail.open){
    if(reverse){
     if(atEnd())direction=-1
     else if(track.scrollLeft<=2)direction=1
    }
    jump(track,direction)
   }
   schedule()
  },delay)
 }
 function pause(){pausedRails.add(id);schedule()}
 const view=new IntersectionObserver(([entry])=>{visible=entry.intersectionRatio>=.45;schedule()},{threshold:[0,.45]})
 view.observe(track)
 renderSignal.addEventListener('abort',()=>{clearTimeout(timer);view.disconnect()},{once:true})
 track.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse'){hover=true;schedule()}},opts)
 track.addEventListener('pointerleave',()=>{hover=false;schedule()},opts)
 track.addEventListener('pointerdown',pause,opts)
 track.addEventListener('focusin',pause,opts)
 track.addEventListener('wheel',ev=>{if(ev.deltaX||(ev.shiftKey&&ev.deltaY))pause()},{passive:true,...opts})
 track.addEventListener('scroll',syncButton,{passive:true,...opts})
 document.addEventListener('visibilitychange',schedule,opts)
 window.addEventListener('resize',schedule,opts)
 pref.addEventListener('change',()=>{if(pref.matches)pause()},opts)
 section.querySelector('.flechas').addEventListener('click',pause,opts)
 btn.addEventListener('click',()=>{
  if(!reverse&&atEnd()){
   track.scrollTo({left:0,behavior:'instant'})
   if(pref.matches)pausedRails.add(id)
   else pausedRails.delete(id)
  }else if(!pausedRails.delete(id))pausedRails.add(id)
  schedule()
 },opts)
 const tabs=[...section.querySelectorAll('[data-network]')]
 for(const tab of tabs)tab.addEventListener('click',()=>{
  selectedNetwork=tab.dataset.network
  for(const other of tabs)other.setAttribute('aria-pressed',other===tab)
  track.innerHTML=postList()
  track.scrollTo({left:0,behavior:'instant'})
  updateRail(track);schedule()
 },opts)
 schedule()
}
const allLinks=where=>`<button class="ver" data-act="${where}">Ver todos ${icon('ArrowUpRight',17)}</button>`
function contactLinks(){
 return `<div class="direcciones">${email?`<a href="mailto:${esc(email)}">${icon('Mail',19)}${esc(email)}</a>`:''}
 ${Object.values(profiles).filter(p=>p.handle.length>1).map(p=>`<a href="${p.url}" ${exterior}>${icon(p.name,20)}${esc(p.handle)} ${icon('ArrowUpRight',16)}</a>`).join('')}</div>`
}
function footer(year){
 const social=Object.values(profiles).filter(p=>p.handle.length>1).map(p=>`<a href="${p.url}" ${exterior} aria-label="${p.name} de ${esc(p.handle)}">${icon(p.name,21)}${p.name}</a>`).join('')
 const wave='<svg width="34" height="24" viewBox="0 0 34 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M1 11v2M5 8v8M9 3v18M13 6v12M17 11v2M21 8v8M25 4v16M29 9v6M33 11v2"/></svg>'
 const logo=$('header .marca svg').outerHTML
 return `<div class="limite pie">
   <div class="linea-pie"><h2 id="contact-label">${wave}Contacto</h2><a href="#inicio" class="al-inicio" aria-label="Volver arriba" title="Volver arriba">${icon('ArrowUp',22)}</a></div>
   ${email?`<div class="mail-pie"><a href="mailto:${esc(email)}">${esc(email)}</a>${button('copy-email','Copiar correo','Copy','copiar',21)}</div>`:''}
   <div class="redes-pie">${social}</div>
   <div class="firma"><a href="#inicio" aria-label="Bruno Horna, inicio">${logo}</a><span>© ${year} Bruno Horna</span></div>
 </div>`
}
async function copyEmail(el){
 try{
  await navigator.clipboard.writeText(email)
  el.innerHTML=icon('Check',21);toast('Correo copiado')
  setTimeout(()=>el.innerHTML=icon('Copy',21),1800)
 }catch{
  const range=document.createRange();range.selectNodeContents($('.mail-pie a'))
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)
  toast('Seleccioná Copiar para guardar el correo')
 }
}
let ro,signal
function render(){
 const profile=model.profile||{}, def=profile.design||'club'
 const chosen=editor?def:(params.get('d')||read(designKey(),def))
 design=designList.some(d=>d[0]===chosen)?chosen:'club'
 doc.dataset.design=design
 doc.dataset.tema=theme
 const date=now()
 events=(model.events||[]).filter(e=>e.date&&!Number.isNaN(+day(e.date))&&(!profile.hidePast||(e.end||e.date)>=date))
 featured=events.filter(e=>e.featured)
 upcoming=events.filter(e=>e.upcoming).sort((a,b)=>a.date.localeCompare(b.date))
 links=model.links||[]
 const ig=profileName(profile.instagram),tk=profileName(profile.tiktok)
 profiles={instagram:{url:'https://www.instagram.com/'+ig+'/',handle:'@'+ig,name:'Instagram',title:'Instagram'},tiktok:{url:'https://www.tiktok.com/@'+tk,handle:'@'+tk,name:'TikTok',title:'TikTok'}}
 email=profile.email||''
 for(const nav of ['barra','movil']){
  $('#'+nav).innerHTML=navItems.map(([id,name,ic])=>`<a href="#${id}">${nav==='movil'?icon(ic,22):''}${name}</a>`).join('')
 }
 $('#acciones').innerHTML=button('search','Buscar','Search')+'<span class="divisor"></span>'+
 (ig?external(profiles.instagram.url,'Instagram','Instagram'):'')+
 (tk?external(profiles.tiktok.url,'TikTok','TikTok'):'')+'<span class="divisor"></span>'+
 (email?`<a class="icono" title="Escribir a ${esc(email)}" aria-label="Escribir a ${esc(email)}" href="mailto:${esc(email)}">${icon('Mail',22)}</a>`:button('contact','Contacto','Mail'))+
 button('appearance','Apariencia y diseño','Contrast','icono',21)
 home.innerHTML=channelBanner()+
 rail('eventos','Eventos recomendados','destacados',featured.map(hero).join(''),allLinks('featured')+autoplayButton('eventos'))+
 rail('proximos','Próximos eventos','proximos',upcoming.map(upcomingCard).join(''),allLinks('all'))+
 rail('links','Mis links','links',links.map(linkCard).join(''),allLinks('links'))
 $('#publicaciones').innerHTML=socialSection()
 $('#contacto').innerHTML=footer(date.slice(0,4))
 ro?.disconnect();signal?.abort();signal=new AbortController()
 ro=new ResizeObserver(entries=>entries.forEach(t=>updateRail(t.target)))
 $$('.pista').forEach(wireRail)
 for(const id of Object.keys(autoplay))setupAutoplay(id)
 $$('section:not(:has(.pista)) .controles').forEach(control=>control.hidden=true)
 updateNav()
}
function updateRail(track){
 const [prev,next]=track.closest('section').querySelectorAll('.flechas .round')
 const max=track.scrollWidth-track.clientWidth
 prev.disabled=track.scrollLeft<=2;next.disabled=track.scrollLeft>=max-2
 prev.parentNode.hidden=max<=2
}
function jump(track,delta){
 const w=track.children[0].getBoundingClientRect().width+parseFloat(getComputedStyle(track).columnGap)
 const position=track.scrollLeft+2*delta
 const index=delta>0?Math.floor(position/w):Math.ceil(position/w)
 const target=(index+delta)*w
 track.scrollTo({left:target,behavior:pref.matches?'instant':'smooth'})
}
function wireRail(track){
 ro.observe(track);updateRail(track)
 track.addEventListener('scroll',()=>updateRail(track),{passive:true})
 track.addEventListener('keydown',ev=>{
   if(['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();jump(track,ev.key==='ArrowLeft'?-1:1)}
 })
 track.addEventListener('dragstart',ev=>ev.preventDefault())
 let startX,initial,moved=false
 track.addEventListener('pointerdown',ev=>{
   if(ev.pointerType!=='mouse'||ev.button!==0)return
   startX=ev.clientX;initial=track.scrollLeft;moved=false
 })
 track.addEventListener('pointermove',ev=>{
   if(startX===undefined||ev.pointerType!=='mouse')return
   const dx=ev.clientX-startX
   if(!moved&&Math.abs(dx)<6)return
   if(!moved){moved=true;track.setPointerCapture(ev.pointerId);track.classList.add('arrastrando')}
   track.scrollLeft=initial-dx
 })
 const end=ev=>{
   if(startX===undefined)return
   startX=undefined
   if(!moved)return
   const w=track.children[0].getBoundingClientRect().width+parseFloat(getComputedStyle(track).columnGap)
   const dist=track.scrollLeft-initial,dir=Math.sign(dist)
   const target=Math.abs(dist)>32?initial+dir*Math.max(1,Math.round(Math.abs(dist)/w))*w:initial
   track.classList.remove('arrastrando')
   track.scrollTo({left:target,behavior:pref.matches?'instant':'smooth'})
   setTimeout(()=>moved=false,0)
 }
 window.addEventListener('pointerup',end,{signal:signal.signal})
 window.addEventListener('pointercancel',end,{signal:signal.signal})
 track.addEventListener('click',ev=>{if(moved){ev.preventDefault();ev.stopPropagation()}},true)
}
let activeNav=''
function updateNav(){
 const end=window.scrollY+innerHeight>=document.documentElement.scrollHeight-12
 const socialTarget=location.hash==='#redes'&&$('#redes').getBoundingClientRect().top>=-10
 const key=end&&!socialTarget?'contacto':navItems.filter(([id])=>$('#'+id).getBoundingClientRect().top<=innerHeight*.32).at(-1)?.[0]||'eventos'
 if(activeNav===key&&$('#barra .activo'))return
 activeNav=key
 for(const a of $$('nav a')){const on=a.hash==='#'+key;a.classList.toggle('activo',on);if(on)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')}
}
let timer
function toast(text){
 const node=$('#aviso');node.textContent=text;node.classList.add('visible');clearTimeout(timer)
 timer=setTimeout(()=>node.classList.remove('visible'),2100)
}
function toggleSaved(id){
 saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id]
 remember('guardados',JSON.stringify(saved))
 $$('[data-save]').filter(x=>x.dataset.save===id).forEach(x=>x.setAttribute('aria-pressed',saved.includes(id)))
 const msg=saved.includes(id)?'En tus guardados':'Eliminado de guardados'
 const label=$('#guardadoTexto')
 if(label)label.textContent=saved.includes(id)?'Guardado':'Guardar'
 if(!modal.open&&!detail.open)toast(msg)
 if(modal.open&&$('#resultados'))loadResults()
}
function showDetail(id){
 const e=events.find(x=>x.id===id); if(!e)return
 detail.innerHTML=`<div class="detalle">${picture(e.image||e.cover,'Flyer de '+e.title,false)}
 ${button('close','Cerrar','X','close',21)}
 <div class="cuerpo"><h2 id="detailTitle">${esc(e.title)}</h2>
 <div class="info">${icon('CalendarDays',19)}${esc(fullDate(e))}</div>
 ${locationText(e)?`<div class="info">${icon('MapPin',19)}${esc(locationText(e))}</div>`:''}
 <button class="chip" style="margin-top:16px" data-save="${esc(e.id)}" aria-pressed="${saved.includes(e.id)}">${icon('Heart',16)}<span id="guardadoTexto">${saved.includes(e.id)?'Guardado':'Guardar'}</span></button>
 ${ticket(e)}</div></div>`
 detail.showModal();detail.scrollTop=0
}
function showDialog(title,body,style=''){
 modal.className=style
 modal.innerHTML=`<div class="dialogTop"><h2 id="dlgTitle">${esc(title)}</h2>${button('close','Cerrar','X','close',20)}</div><div class="cuerpo">${body}</div>`
 modal.showModal();modal.scrollTop=0
}
let activeFilter='all'
function find(open){
 activeFilter=open
 const presets={search:'Buscar',featured:'Eventos recomendados',all:'Próximos eventos',links:'Mis links'}
 const choices=[['all','Eventos'],['featured','Recomendados'],['links','Links'],['saved','Guardados']]
 showDialog(presets[open],`<label class="buscador">${icon('Search',20)}<input id="q" aria-label="Buscar en la web" type="search" autocomplete="off" placeholder="Buscá artista, evento, lugar o link"></label>
 <div class="filtros">${(open==='search'?[['search','Todo'],...choices]:choices).map(([k,t])=>`<button class="chip" data-filter="${k}" aria-pressed="${open===k}">${k==='saved'?icon('Heart',16):''}${t}</button>`).join('')}</div>
 <div id="resultados" aria-live="polite"></div>`)
 $('#q').addEventListener('input',loadResults)
 if(open==='search')$('#q').focus()
 loadResults()
}
const plain=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function loadResults(){
 const q=plain($('#q').value).trim().split(/\s+/)
 const res=(activeFilter==='search'?[...events,...links]:activeFilter==='featured'?featured:activeFilter==='links'?links:activeFilter==='saved'?events.filter(e=>saved.includes(e.id)):upcoming)
  .filter(e=>{const text=plain(e.title+' '+(e.date?locationText(e)+' '+fullDate(e):''));return q.every(s=>text.includes(s))})
 $('#resultados').innerHTML=res.map(e=>{
   const tag=e.date?'button':'a',href=address(e.url)
   return `<${tag} class="resultado" ${e.date?`data-detail="${esc(e.id)}"`:`href="${href}" ${href.startsWith('#')?'':exterior}`}>${picture(e.image||e.cover)}<span><b>${esc(e.title)}</b><small>${e.date?esc(fullDate(e)+' · '+locationText(e)):'Abrir link'}</small></span>${icon(e.date?'ChevronRight':'ArrowUpRight',19)}</${tag}>`
 }).join('')||`<p class="vacio">${activeFilter==='saved'&&!saved.length?'Tocá el corazón de un evento para guardarlo acá.':'No encontramos resultados.'}</p>`
}
function options(){
 const selectors=(name,list,active)=>`<div class="opciones">${list.map(([k,label,ic])=>`<button data-${name}="${k}" aria-pressed="${active===k}">${icon(ic,24)}${label}</button>`).join('')}</div>`
 showDialog('Apariencia',`<h3>Tema</h3>${selectors('theme',themeList,theme)}<h3>Diseño</h3>${selectors('design',designList,design)}`,'preferencias')
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('button,a')
 if(!el)return
 const p=el.dataset
 if(p.save)toggleSaved(p.save)
 if(p.detail)showDetail(p.detail)
 if(p.theme||p.design){
    if(p.theme){theme=p.theme;doc.dataset.tema=theme;remember('tema',theme)}
    if(p.design){
      if(editor) model.profile.design=p.design
      else{
        remember(designKey(),p.design)
        if(params.has('d')){
         params.delete('d')
         const qs=params.toString()
         try{history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash)}catch{}
        }
      }
      render()
    }
    for(const b of $$('[data-theme],button[data-design]'))b.setAttribute('aria-pressed',!!(b.dataset.theme===theme||b.dataset.design===design))
 }
 if(p.filter){
   activeFilter=p.filter
   for(const b of $$('[data-filter]'))b.setAttribute('aria-pressed',b===el)
   $('#dlgTitle').textContent={search:'Buscar',all:'Próximos eventos',featured:'Eventos recomendados',links:'Mis links',saved:'Guardados'}[activeFilter]
   loadResults()
 }
 if(el.closest('dialog')&&el.getAttribute('href')?.startsWith('#'))el.closest('dialog').close()
 switch(p.act){
  case 'copy-email':copyEmail(el);break
  case 'channel-preview':showDialog('Canal de difusión','<p>Esta es una vista previa. En el editor, abrí Canal y elegí Editar canal para agregar tu foto y el enlace de invitación.</p>');break
  case 'close':el.closest('dialog').close();break
  case 'next':case 'prev':jump(el.closest('section').querySelector('.pista'),p.act==='next'?1:-1);break
  case 'search':case 'all':case 'featured':case 'links':find(p.act);break
  case 'contact':showDialog('Contacto',contactLinks());break
  case 'appearance':options();break
 }
})
for(const dlg of [modal,detail])dlg.addEventListener('click',ev=>{
 const r=dlg.getBoundingClientRect()
 if(ev.target===dlg&&(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom))dlg.close()
})
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'&&modal.open&&!detail.open&&ev.target.id==='q'){ev.preventDefault();modal.close();return}
 if((ev.key==='/'||(ev.key==='k'&&(ev.ctrlKey||ev.metaKey)))&&!modal.open&&!detail.open&&$('#acciones button')){ev.preventDefault();find('search')}
})
document.addEventListener('error',e=>{
 const img=e.target;if(img.tagName==='IMG'&&!img.dataset.fallback){img.dataset.fallback='true';img.src=published?emptyPhoto:'assets/img4.webp'}
},true)
if(editor)window.addEventListener('message',e=>{
 if(e.source!==parent||(e.origin!==location.origin&&!(location.protocol==='file:'&&e.origin==='null'))||e.data?.type!=='bruno-preview'||!Array.isArray(e.data.data?.events))return
 model=e.data.data
 if(['instagram','tiktok'].includes(e.data.section))selectedNetwork=e.data.section
 render()
 if(e.data.section==='channel')window.scrollTo({top:0,behavior:'instant'})
})
const isRecord=value=>value&&typeof value==='object'&&!Array.isArray(value)
const hasTextFields=(record,fields)=>isRecord(record)&&fields.every(field=>typeof record[field]==='string')
const isList=(value,validItem)=>Array.isArray(value)&&value.every(validItem)
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(+day(value))&&day(value).toISOString().slice(0,10)===value
function validPublication(payload){
 if(!Number.isSafeInteger(payload?.version)||payload.version<=0)return false
 const data=payload.data
 return hasTextFields(data?.profile,['email','instagram','tiktok','design'])&&typeof data.profile.hidePast==='boolean'&&
  hasTextFields(data.channel,['url','image'])&&
  isList(data.events,e=>hasTextFields(e,['id','title','date','end','venue','city','province','url','image','cover'])&&
   validDate(e.date)&&(!e.end||validDate(e.end))&&typeof e.featured==='boolean'&&typeof e.upcoming==='boolean')&&
  isList(data.links,l=>hasTextFields(l,['title','url','image']))&&
  ['instagram','tiktok'].every(type=>isList(data[type],p=>hasTextFields(p,['url','image'])))
}
async function loadPublication(){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),4500)
 try{
  const response=await fetch(publicUrl,{method:'GET',credentials:'omit',cache:'no-store',signal:controller.signal})
  if(response.ok){
   const payload=await response.json()
   if(payload?.version===0&&payload.data===null)return payload
   if(validPublication(payload)){
    remember(publicCache,JSON.stringify(payload))
    return payload
   }
  }
 }catch{}finally{clearTimeout(timeout)}
 try{
  const cached=JSON.parse(read(publicCache,'null'))
  if(validPublication(cached))return cached
 }catch{}
 return null
}
async function loadSample(){
 if(!model.mostrarMuestra||params.get('demo')==='0'||params.get('preview')==='1')return
 await new Promise(resolve=>{
  const script=document.createElement('script')
  script.src='contenido/muestra.js'
  script.onload=script.onerror=resolve
  document.body.append(script)
 })
 model=window.BRUNO
}
async function start(){
 if(/^https?:$/.test(location.protocol))syncSocial()
 if(!editor&&/^https?:$/.test(location.protocol)){
  home.setAttribute('aria-busy','true')
  home.innerHTML='<p class="limite vacio" role="status">Cargando agenda…</p>'
  const publication=await loadPublication()
  if(!publication){
   home.innerHTML='<p id="eventos" class="limite vacio" role="status">No pudimos cargar la agenda. Volvé a intentar en unos minutos.</p>'
   home.removeAttribute('aria-busy')
   if(location.hash==='#spotify')$('#spotify').scrollIntoView({behavior:'instant'})
   return
  }
  if(publication.version>0){
   published=true
   model=window.BRUNO=publication.data
  }else await loadSample()
 }else if(!editor)await loadSample()
 render()
 home.removeAttribute('aria-busy')
 updateNav()
 const anchor=location.hash.slice(1)
 if(anchor)document.getElementById(anchor)?.scrollIntoView({behavior:'instant'})
 addEventListener('scroll',updateNav,{passive:true})
 addEventListener('hashchange',updateNav)
}
start()

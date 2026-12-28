import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
const root=new URL('../docs/',import.meta.url)
async function data(file,key){
 const body=await readFile(new URL(file,root),'utf8')
 const match=body.match(/^\s*window\.(\w+)\s*=\s*({[\s\S]*})\s*;\s*$/)
 assert.equal(match?.[1],key,'Revisá el formato de '+file)
 return JSON.parse(match[2])
}
const site=await data('contenido/datos.js','BRUNO')
const feed=await data('feed.js','BRUNO_FEED')
test('Canal de difusión y foto predeterminada',async()=>{
 await access(new URL('assets/img6.webp',root))
 if(!site.channel)return
 const {url,image}=site.channel
 assert.equal(typeof url,'string')
 assert.equal(typeof image,'string')
 if(url)assert.equal(new URL(url).protocol,'https:')
 if(image&&!image.startsWith('https://')&&!/^data:image\/(jpeg|png|webp|gif|avif);base64,/.test(image)){
  assert.ok(image.startsWith('assets/')&&!image.includes('..'))
  await access(new URL(image,root))
 }
})
test('Perfil, secciones y fechas',()=>{
 assert.ok(['club','cartelera','panorama'].includes(site.profile.design))
 for(const k of ['events','links','instagram','tiktok'])assert.ok(Array.isArray(site[k]))
 const ids=new Set()
 for(const e of site.events){
  assert.ok(e.id&&!ids.has(e.id))
  ids.add(e.id)
  assert.equal(new Date(e.date+'T12:00Z').toISOString().slice(0,10),e.date)
  if(e.end){assert.ok(e.end>=e.date);assert.equal(new Date(e.end+'T12:00Z').toISOString().slice(0,10),e.end)}
  for(const k of ['city','venue','province'])assert.ok(e[k].trim())
  for(const k of ['featured','upcoming'])assert.equal(typeof e[k],'boolean')
 }
})
test('Portadas, destinos de compra, links y redes',async()=>{
 for(const x of [...site.events,...site.links,...site.instagram,...site.tiktok,...feed.instagram,...feed.tiktok]){
  assert.ok(x.title?.trim())
  assert.ok(x.url.startsWith('#')?site.links.includes(x):new URL(x.url).protocol==='https:')
  assert.ok(x.image)
  for(const path of [x.image,x.cover].filter(Boolean)){
   if(path.startsWith('https://')||/^data:image\/(jpeg|png|avif|webp|gif);base64,/.test(path))continue
   assert.ok(path.startsWith('assets/')&&!path.includes('..'))
   await access(new URL(path,root))
  }
 }
})

import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {apparel,readApparel,editApparel,rawFile} from './exchange.js'

const {styles}=JSON.parse(readFileSync(new URL('./bench.json',import.meta.url)))
let n=0
for(const s of styles){
 const pieces=s.sets['开源纸样']
 const raw=apparel(pieces,s.id)
 const doc=readApparel(raw)
 const head=raw.split('0\r\nVPORT\r\n2\r\n*ACTIVE\r\n')[1].split('0\r\nENDTAB')[0]
 const val=n=>Number(head.split('\r\n'+n+'\r\n')[1].split('\r\n')[0])
 const h=val(40),w=h*val(41)
 assert.equal(val(74),1)
 const ext=raw.split('$EXTMAX\r\n')[1].split('\r\n9\r\n')[0].split('\r\n')
 assert(val(12)-w/2<=0 && val(22)-h/2<=0)
 assert(val(12)+w/2>=Number(ext[1]) && val(22)+h/2>=Number(ext[3]))
 const inserts=raw.split('0\r\nINSERT\r\n').slice(1)
 assert.equal(inserts.length,doc.parts.length)
 for(const [j,p]of doc.parts.entries()){
  const pairs=inserts[j].split('\r\n')
  const ox=+pairs[5],oy=+pairs[7]
  for(const {p:[x,y]}of p.coordinates)assert(x+ox>=0&&y+oy>=0&&x+ox<=Number(ext[1])&&y+oy<=Number(ext[3]))
 }
 assert.equal(doc.parts.length,pieces.length)
 assert(!doc.repeated&&!doc.assumed)
 for(const piece of doc.parts){
  const i=piece.index
  const updated=editApparel(doc,i,1,1)
  const disk=readApparel(new Uint8Array(await rawFile(updated.doc).arrayBuffer()))
  const {w,h}=disk.parts[i].box
  assert(Math.abs(w-piece.box.w-1)<.00001&&Math.abs(h-piece.box.h-1)<.00001)
  assert.equal(disk.parts[i].tags.quantity,piece.tags.quantity)
  for(const p of doc.parts)if(p!==piece){
   const q=disk.parts[p.index]
   assert.equal(raw.slice(p.start,p.end),disk.raw.slice(q.start,q.end))
  }
  assert.throws(()=>editApparel(doc,i,101,0))
  n++
 }
 const [a,b]=doc.parts
 if(b){
  const dup=readApparel(raw.replaceAll(b.key,a.key))
  assert(dup.repeated)
  assert.throws(()=>editApparel(dup,0,1,0))
 }
 assert.throws(()=>readApparel(raw.replace('$INSUNITS\r\n70\r\n4','$INSUNITS\r\n70\r\n1')))
 assert.throws(()=>readApparel(raw.replace('VERTEX','SPLINE')))
 assert.throws(()=>readApparel(raw.slice(0,-8)))
 console.log(s.id,doc.parts.length,'pieces checked')
}
assert.equal(n,19)
console.log('PASS',n,'individual width + height edits, all other blocks byte-identical')

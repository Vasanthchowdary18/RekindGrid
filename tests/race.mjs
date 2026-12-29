import {Buyer,provision,log,sql,key} from './support.mjs'
import assert from 'node:assert/strict'
const base=await provision()
const suffix=key().slice(0,8)
sql("INSERT INTO account(id,email,password_hash) SELECT gen_random_uuid(),'race"+suffix+"-'||n||'@example.test',password_hash FROM account CROSS JOIN generate_series(1,20) n WHERE email='"+base.email+"'")
const buyers=Array.from({length:20},()=>new Buyer())
for (let i=0;i<20;i+=4) {
  await Promise.all(buyers.slice(i,i+4).map((b,j)=>b.login({email:'race'+suffix+'-'+(i+j+1)+'@example.test',password:base.password})))
}
for(let n=1;n<=25;n++) {
  const carts=await Promise.all(buyers.map(b=>b.cart([111])))
  const results=await Promise.all(buyers.map((b,i)=>b.reserve(carts[i].version,key(),null)))
  const wins=results.filter(r=>r.status==='HELD')
  const conflicts=results.filter(r=>r.code==='STOCK_CHANGED')
  assert.equal(wins.length,1)
  assert.equal(conflicts.length,19)
  const id=wins[0].id
  const lines=sql("SELECT count(*) FROM order_line l JOIN orders o ON o.id=l.order_id WHERE o.status='HELD' AND l.device_id=111")
  assert.equal(lines,'1')
  assert.equal(sql("SELECT count(*) FROM orders o JOIN account a ON o.buyer_id=a.id WHERE a.email LIKE 'race"+suffix+"-%'"),String(n))
  await buyers[results.indexOf(wins[0])].call('orders/'+id+'/cancel',{expectedVersion:0})
  log('RG-16 round '+n+' one hold, 19 conflicts, zero partial orders, winner '+id)
}

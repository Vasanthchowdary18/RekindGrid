import assert from 'node:assert/strict'
import {Buyer,key,provision} from './support.mjs'

const seller=new Buyer(), buyer=new Buyer()
await seller.login(await provision())
await buyer.login(await provision())
const path='profile/shop', library='profile/discovery'
await seller.call(path,{name:'Sample workshop',pin:'523001'})
const shop=(await seller.call(path)).shops[0]
assert.equal(shop.pin,'523001')
const admin=new Buyer()
await admin.login(await provision(true))
await buyer.call('staff/shops/'+shop.id,{state:'APPROVED'},403,'PATCH')
assert.equal(shop.approval,'PENDING')
const listing={brand:'Dell',model:'Testbook',cpu:'Core i5',ram:16,ssd:512,health:91,grade:'Excellent',price:32100}
await seller.call(path+'/units',listing,403)
await admin.call('staff/shops/'+shop.id,{state:'APPROVED'},200,'PATCH')
await admin.call('staff/shops/'+shop.id,{state:'APPROVED'},409,'PATCH')
const id=await seller.call(path+'/units',listing)
const unit=path+'/units/'+id
const details=await buyer.call('devices/'+id)
assert.equal(details.shopId,shop.id)
assert.equal(details.pricePaise,3210000)
const search='devices?shop='+shop.id+'&grade=Excellent&q=Dell%20i5'
assert.equal((await buyer.call(search)).total,1)
assert.equal((await buyer.call('devices?shop='+shop.id+'&grade=Good')).total,0)
await buyer.call(library+'/recent/'+id,undefined,200,'PUT')
await buyer.call(library+'/saved/'+id,undefined,200,'PUT')
const feed=await buyer.call(library)
assert.equal(feed.saved[0].id,id)
assert.equal(feed.recent[0].id,id)
assert.ok(feed.suggested.length && feed.suggested.every(x=>x.id!==id&&x.available))
assert.deepEqual((await seller.call(library)).saved,[])
const edit={version:0,price:32000,listed:false}
await buyer.call(unit,edit,409,'PUT')
await seller.call(unit,edit,200,'PUT')
assert.equal((await buyer.call(search)).total,0)
assert.equal((await buyer.call(library)).saved[0].available,false)
await buyer.cart([id],409)
await seller.call(unit,edit,409,'PUT')
await seller.call(unit,{...edit,version:1,listed:true},200,'PUT')
const cart=await buyer.cart([id])
assert.equal(cart.totalPaise,3200000)
const order=await buyer.reserve(cart.version,key(),201,'SHOP_523001')
try {
  const held=(await seller.call(path)).inventory[0]
  assert.ok(held.locked)
  await seller.call(unit,{...edit,version:held.version},409,'PUT')
} finally {
  await buyer.call('orders/'+order.id+'/cancel',{expectedVersion:0})
}
await buyer.call(library+'/recent',undefined,200,'DELETE')
await buyer.call(library+'/saved/'+id,undefined,200,'DELETE')
assert.deepEqual(await buyer.call(library),{saved:[],recent:[],suggested:[]})
await seller.call(unit,{...edit,version:(await seller.call(path)).inventory[0].version},200,'PUT')
console.log('PASS: shop ownership, price, search, stock locks, wishlist, history and recommendations')

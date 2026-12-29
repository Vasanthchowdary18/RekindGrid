import assert from 'node:assert/strict'
import {Buyer, key, provision} from './support.mjs'

const buyer=new Buyer(),staff=new Buyer(),other=new Buyer()
await buyer.login(await provision())
await other.login(await provision())
await staff.login(await provision(true))
for(const address of ['SHOP_523001','HOME_7_500081']){
  const item=(await buyer.call('devices?size=1')).items[0]
  const cart=await buyer.cart([item.id])
  const {id}=await buyer.reserve(cart.version,key(),201,address)
  const path='orders/'+id
  const pay=(method,outcome,k=key(),status=200)=>
    buyer.call(path+'/attempts',{method,outcome},status,'POST',k)
  await pay('INVALID','APPROVE',key(),422)
  await pay('CARD','DECLINE')
  const k=key(),method=address.startsWith('SHOP')?'UPI':'NET_BANKING'
  const approval=await pay(method,'APPROVE',k)
  assert.equal((await pay(method,'APPROVE',k)).attemptId,approval.attemptId)
  await pay('CARD','APPROVE',k,409)
  await other.call(path,undefined,404)
  for(const nextStatus of ['PACKED','SHIPPED','DELIVERED']){
    const order=await buyer.call(path)
    assert.equal(order.addressCode,address)
    assert.equal(order.payments.length,2)
    assert.equal(order.payments.find(p=>p.outcome==='APPROVE').method,method)
    await staff.call('staff/'+path,{expectedVersion:order.version,nextStatus},200,'PATCH')
  }
  const complete=await buyer.call(path)
  assert.equal(complete.status,'DELIVERED')
  assert.deepEqual(complete.events.map(e=>e.status),['HELD','PAID','PACKED','SHIPPED','DELIVERED'])
}
console.log('PASS: payment validation, decline, replay, ownership, pickup and delivery')

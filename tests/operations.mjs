import assert from 'node:assert/strict'
import {Buyer,key,provision} from './support.mjs'

const buyer=new Buyer(),other=new Buyer(),staff=new Buyer()
await buyer.login(await provision())
await other.login(await provision())
await staff.login(await provision(true))
await buyer.call('staff/admin',null,403)
const item=(await buyer.call('devices?size=1')).items[0]
const cart=await buyer.cart([item.id])
const {id}=await buyer.reserve(cart.version,key(),201,'HOME_3_523001')
const order='orders/'+id
const review=order+'/reviews/'+item.id
const claim=order+'/returns'
const decision='staff/returns/'+id
const comment='Verified purchase '+key()
const feedback={stars:4,comment}
await buyer.call(review,feedback,404)
await buyer.call(claim,{reason:'DAMAGED'},404)
await buyer.call(order+'/attempts',{outcome:'APPROVE',method:'UPI'},200,'POST',key())
for(const nextStatus of ['PACKED','SHIPPED','DELIVERED']){
  const {version}=await buyer.call(order)
  await staff.call('staff/'+order,{expectedVersion:version,nextStatus},200,'PATCH')
}
await other.call(review,feedback,404)
await other.call(claim,{reason:'FAULTY'},404)
await buyer.call(order+'/reviews/999999999',feedback,409)
await buyer.call(review,{...feedback,stars:6},422)
await buyer.call(review,feedback)
await buyer.call(review,feedback,409)
const visible=async()=> (await other.call('reviews/'+item.id)).some(x=>x.comment===comment)
assert.ok(await visible())
await staff.call('staff/reviews/'+id+'/'+item.id,undefined,200,'DELETE')
assert.equal(await visible(),false)
await buyer.call(claim,{reason:'DAMAGED'})
await buyer.call(claim,{reason:'OTHER'},409)
const initial=await staff.call('staff/admin')
assert.ok(initial.returns.some(c=>c.orderId===id))
await staff.call(decision,{state:'REFUNDED'},409,'PATCH')
await staff.call(decision,{state:'APPROVED'},200,'PATCH')
await staff.call(decision,{state:'REFUNDED'},200,'PATCH')
await staff.call(decision,{state:'REFUNDED'},409,'PATCH')
const result=await buyer.call(order+'/support')
assert.ok(result.returns[0].refundId)
assert.equal(result.returns[0].state,'REFUNDED')
assert.equal((await staff.call('staff/admin')).refundedPaise,initial.refundedPaise+cart.totalPaise)
assert.equal((await buyer.call('devices/'+item.id)).available,false)
console.log('PASS: ownership, verified review moderation, full returns and duplicate refund prevention')

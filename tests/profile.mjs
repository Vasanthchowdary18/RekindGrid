import assert from 'node:assert/strict'
import {Buyer,key} from './support.mjs'

async function buyer() {
  const client=new Buyer()
  const creds={email:'profile-'+key()+'@example.test',password:key()}
  await client.session()
  await client.call('accounts',creds,201)
  await client.login(creds)
  return {client,creds}
}

const {client,creds}=await buyer()
const other=await buyer()
const initial=await client.call('profile')
assert.equal(initial.googleLinked,false)
assert.equal(initial.passwordEnabled,true)
const addresses=['HOME_23_523001','SHOP_500081']
const update={displayName:'Demo Buyer',version:initial.version,addresses}
const saved=await client.call('profile',update,200,'PUT')
assert.deepEqual(saved.addresses,addresses)
assert.equal(saved.displayName,update.displayName)
await client.call('profile',update,409,'PUT')
for (const invalid of [['SHOP_000000'],[addresses[0],addresses[0]],['HOME_0_523001']]) {
  await client.call('profile',{...update,version:saved.version,addresses:invalid},422,'PUT')
}
assert.deepEqual((await other.client.call('profile')).addresses,[])
const reversed=await client.call('profile',{...update,version:saved.version,addresses:[...addresses].reverse()},200,'PUT')
assert.equal(reversed.addresses[0],addresses[1])
await client.call('profile/google',{password:key(),idToken:'invalid'},401)
const session=await client.call('session')
if(session.firebase) await client.call('profile/google',{password:creds.password,idToken:'invalid'},401)
const fresh=new Buyer()
await fresh.login(creds)
assert.deepEqual(await fresh.call('profile'),reversed)
const empty=await fresh.call('profile',{...update,version:reversed.version,addresses:[]},200,'PUT')
assert.deepEqual(empty.addresses,[])
console.log('Buyer isolation, validation, concurrency, default ordering, removal and failed linking passed')

import {Buyer,provision,log,sql,key,sleep} from './support.mjs'
import assert from 'node:assert/strict'
const a=new Buyer()
await a.login(await provision())
const held=await a.reserve((await a.cart([116])).version)
const path='orders/'+held.id
assert.equal(sql("SELECT extract(epoch from (expires_at-created_at))::int FROM orders WHERE id='"+held.id+"'"),'600')
const {execFile}=await import('node:child_process')
const {promisify}=await import('node:util')
const hold=promisify(execFile)('psql.exe',['-X','-w','-U','rg_test','-d','rg_test','-v','ON_ERROR_STOP=1','-c',
  "BEGIN; UPDATE orders SET expires_at=clock_timestamp()+interval '400 milliseconds' WHERE id='"+held.id+"'; SELECT pg_sleep(1.5); COMMIT;"])
await sleep(450)
const payment=a.call(path+'/attempts',{outcome:'APPROVE'},409,'POST',key())
await Promise.all([hold,payment])
assert.equal((await a.call(path)).status,'EXPIRED')
assert.equal(sql("SELECT count(*) FROM attempt WHERE order_id='"+held.id+"'"),'0')
assert.equal(sql("SELECT count(*) FROM device WHERE id=116 AND active_order_id IS NOT NULL"),'0')
assert.equal(sql("SELECT count(*) FROM device d JOIN orders o ON d.active_order_id=o.id WHERE o.status IN ('EXPIRED','CANCELLED')"),'0')
assert.equal(sql("SELECT count(*) FROM order_line l JOIN orders o ON o.id=l.order_id JOIN device d ON d.id=l.device_id WHERE o.status IN ('PAID','PACKED','SHIPPED','DELIVERED') AND d.active_order_id IS DISTINCT FROM o.id"),'0')
log('RG-24 concurrent approval waiting on a lock through the deadline was rejected. No ownership leaks.')

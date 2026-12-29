import {sql,log} from './support.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const id=[...readFileSync('results/checks.log','utf8').matchAll(/Restart fixture ([\da-f-]+)/g)].at(-1)[1]
if(process.argv.includes('--prepare')) {
  assert.equal(sql("UPDATE orders SET expires_at=clock_timestamp()-interval '1 second' WHERE id='"+id+"' AND status='HELD' RETURNING id"),id)
} else {
  assert.equal(sql('SELECT count(DISTINCT id) FROM device'),'24')
  assert.equal(sql("SELECT count(*) FROM order_event WHERE order_id='"+id+"' AND status='EXPIRED'"),'1')
  assert.equal(sql("SELECT count(*) FROM device WHERE active_order_id='"+id+"'"),'0')
  log('RG-07,21 after restart 24 unique units and exactly one expiry for '+id)
}

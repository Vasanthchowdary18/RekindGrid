import {sql,log,sleep} from './support.mjs'
import assert from 'node:assert/strict'
const id=sql("SELECT event_id FROM outbox WHERE sent_at IS NOT NULL ORDER BY sent_at LIMIT 1")
assert.match(id,/^[a-f0-9-]{36}$/)
const filter=" WHERE event_id='"+id+"'"
sql("DELETE FROM processed"+filter+"; UPDATE outbox SET payload=payload||'{\"seq\":\"bad\"}'::jsonb,sent_at=NULL,available_at=now(),tries=0"+filter)
try {
  for(let i=1;i<=5;i++){
    let tries=0
    for(let j=0;j<15 && tries<i;j++){
      await sleep(450)
      tries=Number(sql("SELECT tries FROM outbox"+filter))
    }
    assert.equal(tries,i)
    if(i<5) sql('UPDATE outbox SET available_at=now()'+filter)
  }
  assert.equal(sql("SELECT available_at IS NULL AND sent_at IS NULL FROM outbox"+filter),'t')
  log('RG-31 parked after five failures, retry intervals accelerated in rg_test')
} finally {
  sql("UPDATE outbox o SET payload=jsonb_set(o.payload,'{seq}',to_jsonb(e.seq)),tries=0,available_at=now() FROM order_event e WHERE o.event_id=e.id AND o.event_id='"+id+"'")
}
await sleep(3000)
assert.equal(sql('SELECT sent_at IS NOT NULL FROM outbox'+filter),'t')
log('Manual replay recovered parked event')

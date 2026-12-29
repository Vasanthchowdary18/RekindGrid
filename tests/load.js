import http from 'k6/http'
import {Trend, Rate} from 'k6/metrics'
import {sleep} from 'k6'

const reads=new Trend('catalogue_ms',true)
const plans=new Trend('planner_ms',true)
const errors=new Rate('unexpected')
const root='http://127.0.0.1:8091/api/v1/'
export const options={
  vus:10, duration:__ENV.WARM?'30s':'120s',noCookiesReset:true,
  thresholds:{catalogue_ms:['p(95)<500'],planner_ms:['p(95)<800'],unexpected:['rate<0.01']}
}
let csrf
export default function(){
  if(!csrf) {
    const session=http.get(root+'session')
    if(session.status!==200){errors.add(true);return}
    csrf=session.json('csrfToken')
  }
  const read=http.get(root+'devices?ram=16&health=80&page='+(__ITER%10))
  reads.add(read.timings.duration)
  errors.add(read.status!==200||!read.json('items').length)
  const plan=http.post(root+'plans',JSON.stringify({
    quantity:3,minRamGb:16,minHealth:91,budgetPaise:8000000,sameModel:__ITER%2===0,q:''
  }),{headers:{'Content-Type':'application/json','X-CSRF-TOKEN':csrf}})
  plans.add(plan.timings.duration)
  errors.add(plan.status!==200||plan.json('items').length!==3)
  sleep(0.25)
}

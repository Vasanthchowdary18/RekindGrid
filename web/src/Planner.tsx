import { specs } from "./api"
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { ApiError, useSession, requestPlan, type Requirements } from './api'
import { Laptop } from './Catalogue'
import { Add } from './Cart'
import { money } from './store'
import s from './Planner.module.css'

const defaults = {quantity:'3',minRamGb:'16',minHealth:'91',budget:'80000',sameModel:'false',q:''}
type Field = keyof typeof defaults
function fields(params:URLSearchParams) {
  const values = {...defaults}
  for(const key of Object.keys(defaults) as Field[]) values[key] = params.get(key) ?? defaults[key]
  return values
}
const whole = (min:number,max:number,message:string) =>
  z.string().refine(v=>/^\d+$/.test(v) && +v>=min && +v<=max,message)
const budget = whole(1,10000000,'Enter ₹1 to ₹1,00,00,000 in whole rupees.')
const schema = z.object({
  quantity:whole(1,24,'Choose 1 to 24 laptops.'),
  minRamGb:z.enum(['8','16','32']),
  minHealth:whole(0,100,'Enter a whole percentage from 0 to 100.'),
  budget,
  sameModel:z.enum(['true','false']),
  q:z.string().max(60,'Use up to 60 characters.')
}).transform(f=>({
  quantity:+f.quantity, minRamGb:+f.minRamGb, minHealth:+f.minHealth,
  budgetPaise:+f.budget*100, sameModel:f.sameModel==='true', q:f.q.trim()
}))

export function Planner() {
  const [params,setParams] = useSearchParams()
  const navigate = useNavigate()
  const [submitted,setSubmitted] = useState(false)
  const form = fields(params)
  const parsed = schema.safeParse(form)
  function change(key:Field,value:string) {
    setParams({...form,[key]:value},{replace:true})
  }
  function error(key:Field) {
    return submitted && parsed.error?.issues.find(i=>i.path[0]===key)?.message
  }
  function number(key:'quantity'|'budget'|'minHealth',title:string,hint:string) {
    return <label>{title}
      <input name={key} inputMode="numeric" value={form[key]} aria-invalid={!!error(key)}
        onChange={e=>change(key,e.target.value)}/>
      {error(key)?<span role="alert">{error(key)}</span>:<span>{hint}</span>}
    </label>
  }
  return <section className={s.wrap}>
    <small>LAB PLANNER &nbsp; / &nbsp; 01</small>
    <h1>Build a lab kit</h1>
    <form onSubmit={e=>{
      e.preventDefault()
      setSubmitted(true)
      if (!parsed.success) {
        const field = e.currentTarget.elements.namedItem(String(parsed.error.issues[0].path[0]))
        if (field instanceof HTMLElement) field.focus()
        return
      }
      navigate('/planner/result?'+new URLSearchParams(form))
    }}>
      <div className={s.layout}>
        <div className={s.panel}>
          <h2>What does your lab need?</h2>
          <div className={s.fields}>
            {number('quantity','Number of laptops','Choose 1–24 devices.')}
            {number('budget','Total budget (₹)','For the whole kit, in rupees.')}
            <label>Minimum RAM
              <select name="minRamGb" value={form.minRamGb} onChange={e=>change('minRamGb',e.target.value)}>
                {!['8','16','32'].includes(form.minRamGb) && <option value={form.minRamGb}>Choose RAM</option>}
                {[8,16,32].map(n=><option key={n} value={n}>{n} GB</option>)}
              </select>
              {error('minRamGb')?<span role="alert">Choose 8, 16 or 32 GB.</span>:<span>Per laptop, including higher capacities.</span>}
            </label>
            {number('minHealth','Minimum battery health (%)','From 0 to 100, for each laptop.')}
          </div>
          <label>Model or processor (optional)
            <input name="q" maxLength={60} placeholder="e.g. ThinkPad or Core i5" value={form.q} onChange={e=>change('q',e.target.value)}/>
            {error('q') && <span role="alert">{error('q')}</span>}
          </label>
          <label className={s.toggle}>
            <input name="sameModel" type="checkbox" role="switch" checked={form.sameModel==='true'}
              onChange={e=>change('sameModel',String(e.target.checked))}/>
            <div>Require the same model<span>All laptops must belong to one model family.</span></div>
          </label>
          {error('sameModel') && <span role="alert">Choose a model preference.</span>}
        </div>
        <aside className={s.summary}>
          <small>YOUR BUDGET</small>
          <strong>{budget.safeParse(form.budget).success?money(+form.budget*100):'—'}</strong>
          <p>{form.sameModel==='true'?'One model family':'Mixed models allowed'}</p>
          <hr/>
          <p>We’ll find the lowest total price for the exact number of laptops you need. If the budget falls short, you’ll see the difference.</p>
          <button className="primary">Find kit →</button>
        </aside>
      </div>
    </form>
  </section>
}

export function PlanResult() {
  const [params] = useSearchParams()
  const form = fields(params)
  const parsed = schema.safeParse(form)
  const search = '?'+new URLSearchParams(form)
  if (!parsed.success) return <p role="alert">Check your requirements. <Link to={'/planner'+search}>Edit requirements</Link></p>
  return <Quote input={parsed.data} search={search}/>
}

function Quote({input,search}:{input:Requirements;search:string}) {
  const session = useSession()
  const token = session.data?.csrfToken
  const query = useQuery({
    queryKey:['plan',input], enabled:!!token, refetchOnWindowFocus:false,
    refetchOnReconnect:false, gcTime:0,
    queryFn:async ({signal})=>{
      try {
        return await requestPlan(input,token!,signal)
      } catch(e) {
        if (!(e instanceof ApiError) || e.status!==403) throw e
        const fresh = await session.refetch()
        if (!fresh.data || fresh.isError) throw e
        return requestPlan(input,fresh.data.csrfToken,signal)
      }
    }
  })
  const plan = query.data
  const back = <Link to={'/planner'+search}>← Edit requirements</Link>
  if (query.isError || (!token && session.isError)) return <section className={s.wrap}>
    <p role="alert">{query.error instanceof ApiError && [400,422].includes(query.error.status)
      ? 'Check the quantities and budget.' : 'We couldn’t check availability. Your requirements are saved in this link.'}</p>
    <div className="actions">{back}<button onClick={()=>token?query.refetch():session.refetch()}>Try again</button></div>
  </section>
  if (!plan || query.isFetching) return <section className={s.wrap}><p role="status">Checking available laptops…</p>{back}</section>
  const short = plan.outcome==='INSUFFICIENT_STOCK'
  const over = plan.outcome==='OVER_BUDGET'
  const ok = plan.outcome==='RECOMMENDED'
  return <section className={s.wrap}>
    <small>LAB PLANNER &nbsp; / &nbsp; 02</small>
    <h1>{short?'Not enough matching laptops':over?'Your kit is over budget':'Your recommended kit'}</h1>
    <p className={s.requirements}>{input.quantity} {input.quantity===1?'laptop':'laptops'} · {input.minRamGb} GB RAM or more · {input.minHealth}% battery health or better · {input.sameModel?'Same model':'Mixed models allowed'}{input.q && ' · '+input.q}</p>
    <div className={s.layout}>
      <div className={s.panel}>
        {short ? <>
          <h2>{plan.eligibleCount} of {input.quantity} available</h2>
          <p>{input.sameModel && plan.eligibleCount>0
            ? 'The largest matching model family has only '+plan.eligibleCount+' qualifying '+(plan.eligibleCount===1?'laptop.':'laptops.')
            : 'There aren’t enough available laptops that meet every requirement.'}</p>
          <p>Change the quantity or minimums to search again.</p>
        </> : <>
          <h2>Selected laptops</h2>
          <p>{input.sameModel?'We compared the cheapest complete kit in each qualifying family.':
            'These are the lowest-priced available laptops that meet all your minimums.'}</p>
          {plan.items.map(u=><Link className={s.row} key={u.id} to={'/devices/'+u.id} state={{from:'/planner/result'+search}}>
            <Laptop id={u.id}/>
            <div>#{u.id} · {u.model}<span>{u.cpu} · {specs(u)}</span>
              <span>✓ {u.ramGb} GB RAM &nbsp; ✓ {u.health}% battery health</span></div>
            <b>{money(u.pricePaise)}</b>
          </Link>)}
        </>}
      </div>
      <aside className={s.summary}>
        <small>{short?'YOUR BUDGET':'KIT TOTAL'}</small>
        <strong>{money(short?input.budgetPaise:plan.totalPaise)}</strong>
        {!short && <>
          <p>Budget {money(input.budgetPaise)}</p>
          <b className={over?s.warn:s.balance}>{over?money(plan.gapPaise)+' short':money(input.budgetPaise-plan.totalPaise)+' remaining'}</b>
        </>}
        <hr/>
        <p>{short?'A complete kit is required.':over?'Edit your budget or requirements to continue.':'This quote reflects current availability. Devices are still unreserved.'}</p>
        {ok && <><Add ids={plan.items.map(item=>item.id)} plan={search}/>
          <button onClick={()=>window.print()}>Print kit quote</button></>}
        {back}
      </aside>
    </div>
  </section>
}

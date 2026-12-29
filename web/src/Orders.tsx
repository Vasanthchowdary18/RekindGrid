import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ApiError } from './api'
import { Lines, Notice } from './Cart'
import { campus, date, money, paid, usePrivate, useShop, type Order, type Summary, type Result } from './store'

const next:Record<string,string>={PAID:'PACKED',PACKED:'SHIPPED',SHIPPED:'DELIVERED'}
function Status({value}:{value:string}) {
  return <span className={'badge '+value}>{value.toLowerCase()}</span>
}

export function Orders({staff=false}:{staff?:boolean}) {
  const [params,set]=useSearchParams()
  const filter=params.get('status')||''
  const base=staff?'staff/orders':'orders'
  const query=usePrivate<Summary[]>(base+(staff?'?status='+encodeURIComponent(filter):''))
  return <>
    <div className="bar"><h2>{staff?'Fulfilment queue':'My orders'}</h2>
      <div className="actions">
        {staff && <Link to="/staff/report">Operations report</Link>}
        <button disabled={query.isFetching} onClick={()=>query.refetch()}>Refresh</button>
      </div>
    </div>
    {staff && <label>Filter by status<select value={filter} onChange={e=>set({status:e.target.value})}>
      <option value="">All open orders</option>
      {Object.keys(next).map(k=><option key={k}>{k}</option>)}
    </select></label>}
    {query.isError?<Notice error={query.error} retry={query.refetch}/>:query.isPending?<p role="status">Loading orders…</p>:
      !query.data.length?<div className="actions"><p>{staff?'No orders waiting here.':'No orders yet.'}</p>
        {!staff && <Link to="/devices">Shop laptops</Link>}</div>:
      <section className="orderList">{query.data.map(o=>
        <Link key={o.id} to={'/'+base+'/'+o.id+(!staff && o.status==='HELD'?'/pay':'')}>
          <div>#{o.id.slice(0,8)}<p>{date(o.createdAt)}</p></div>
          <span>{o.deviceCount} {o.deviceCount===1?'device':'devices'}</span>
          <b>{money(o.totalPaise)}</b><Status value={o.status}/>
          <span>{!staff && o.status==='HELD'?'Resume':'Open'} →</span>
        </Link>)}</section>}
  </>
}

function Payment({order,received,refresh}:{order:Order;received:number;refresh:()=>Promise<unknown>}) {
  const {send,client,actor}=useShop()
  const navigate=useNavigate()
  const path='orders/'+order.id
  const storage='payment:'+actor?.id+':'+order.id
  const [unknown,setUnknown]=useState(!!sessionStorage.getItem(storage))
  const [busy,setBusy]=useState(false)
  const [declined,setDeclined]=useState(false)
  const [error,setError]=useState<unknown>()
  const [now,setNow]=useState(Date.now)
  const duration=Date.parse(order.expiresAt)-Date.parse(order.serverTime)
  const left=Math.max(0,Math.ceil((duration-Math.max(0,now-received))/1000))
  const ended=left===0
  useEffect(()=>{
    const interval=setInterval(()=>setNow(Date.now()),1000)
    return ()=>clearInterval(interval)
  },[])
  const refreshRef=useRef(refresh)
  refreshRef.current=refresh
  useEffect(()=>{
    if(!ended) return
    void refreshRef.current()
    const timer=setInterval(()=>void refreshRef.current(),4000)
    return ()=>clearInterval(timer)
  },[ended])

  async function act(outcome:'APPROVE'|'DECLINE'|'CANCEL') {
    if(ended||busy||unknown) return
    const cancel=outcome==='CANCEL'
    if(cancel&&!confirm('Release all devices in this reservation?')) return
    setBusy(true)
    setError(null)
    setDeclined(false)
    const key=crypto.randomUUID()
    sessionStorage.setItem(storage,JSON.stringify({key,outcome}))
    try {
      const result=cancel?await send<Result>(path+'/cancel','POST',{expectedVersion:order.version}):
        await send<Result>(path+'/attempts','POST',{outcome},key)
      sessionStorage.removeItem(storage)
      if(result.outcome==='DECLINE') setDeclined(true)
      await refresh()
      void client.invalidateQueries({queryKey:['devices']})
      if(result.status==='PAID') navigate('/'+path+'/receipt',{replace:true})
      if(cancel) navigate('/'+path,{replace:true})
    } catch(e) {
      setError(e)
      if(e instanceof ApiError && e.status<500) {
        sessionStorage.removeItem(storage)
        await refresh()
      } else setUnknown(true)
    } finally {setBusy(false)}
  }
  return <aside className="bill">
    <small>PAYMENT SIMULATOR</small>
    <strong>{money(order.totalPaise)}</strong>
    <b>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')} remaining</b>
    <span role="status">{ended?'Checking the final order status…':left<=60?'Less than a minute remains.':''}</span>
    {declined && <p role="status">Declined. Your hold is still active. You can try again.</p>}
    {!!error && <Notice error={error}/>}
    {unknown ? <>
      <p role="alert">Response unknown. Check the order before trying again.</p>
      <button disabled={busy} onClick={async ()=>{
        setBusy(true)
        try {
          await refresh()
          sessionStorage.removeItem(storage)
          setUnknown(false)
          setError(null)
        } catch(e) {setError(e)} finally {setBusy(false)}
      }}>Check status</button>
    </> : <>
      <button disabled={ended||busy} className="primary" onClick={()=>act('APPROVE')}>Simulate approval</button>
      <button disabled={ended||busy} onClick={()=>act('DECLINE')}>Simulate decline</button>
      <button disabled={ended||busy} onClick={()=>act('CANCEL')}>Cancel reservation</button>
    </>}
  </aside>
}

function Fulfil({order}:{order:Order}) {
  const {send}=useShop()
  const [error,setError]=useState<unknown>()
  const [busy,setBusy]=useState(false)
  const navigate=useNavigate()
  const target=next[order.status]
  async function advance() {
    if(!target||busy||!confirm('Mark '+order.lines.map(l=>'#'+l.id).join(', ')+' as '+target.toLowerCase()+'?'))return
    setBusy(true)
    try {
      await send('staff/orders/'+order.id,'PATCH',{expectedVersion:order.version,nextStatus:target})
      navigate('/staff/orders',{replace:true})
    } catch(e) {setError(e)} finally {setBusy(false)}
  }
  return <aside className="bill">
    <strong>{campus(order.addressCode)}</strong>
    <p>Check each device ID before changing the order status.</p>
    {error?<Notice error={error} retry={()=>location.reload()}/>:target &&
      <button className="primary" disabled={busy} onClick={advance}>Mark {target.toLowerCase()}</button>}
    <Link to="/staff/orders">Return to queue</Link>
  </aside>
}

export function Detail({staff=false,view='timeline'}:{staff?:boolean;view?:string}) {
  const {id}=useParams()
  const base=staff?'staff/orders':'orders'
  const query=usePrivate<Order>(base+'/'+id)
  if(query.isError) return <><Notice error={query.error} retry={query.refetch}/><Link to={'/'+base}>Back to orders</Link></>
  if(query.isPending) return <p role="status">Loading order…</p>
  const order=query.data
  const receipt=view==='receipt' && paid.includes(order.status)
  const held=order.status==='HELD'
  const pay=held && view==='pay'
  return <>
    <div className="bar">
      <h2>{staff?'Fulfilment check':pay?'Payment simulator':receipt?'Paid · simulated':'Order timeline'}</h2>
      <button disabled={query.isFetching} onClick={()=>query.refetch()}>Refresh status</button>
    </div>
    <div className="split">
      <article>
        <div className="bar"><strong>{money(order.totalPaise)}</strong><Status value={order.status}/></div>
        <p>Order {order.id}</p>
        <p>{campus(order.addressCode)} · {date(order.createdAt)}</p>
        <Lines items={order.lines}/>
      </article>
      <div className="stack">
        {staff?<Fulfil order={order}/>:pay?<Payment key={order.id} order={order} received={query.dataUpdatedAt}
          refresh={()=>query.refetch({throwOnError:true})}/>:<aside className="bill">
          {held && <Link className="primary" to={'/orders/'+order.id+'/pay'}>Resume payment</Link>}
          {['CANCELLED','EXPIRED'].includes(order.status) && <>
            <p>This hold ended and its laptops were released.</p>
            <Link to={'/planner'+(sessionStorage.getItem('lastPlan')||'')}>Plan another kit</Link>
          </>}
          {receipt && <Link className="primary" to={'/orders/'+order.id}>Track order</Link>}
          {!receipt && paid.includes(order.status) && <Link to={'/orders/'+order.id+'/receipt'}>Payment receipt</Link>}
          <Link to="/orders">My orders</Link>
        </aside>}
        <article><h3>Order history</h3>
          <ol className="history">{order.events.map(event=><li key={event.seq}>
            <b>{event.status.toLowerCase()}</b><p>{date(event.createdAt)}</p>
          </li>)}</ol>
        </article>
      </div>
    </div>
  </>
}

type Report={counts:{status:string;count:number}[];paidPaise:number;asOf:string;pending:number;parked:number}
export function ReportPage() {
  const query=usePrivate<Report>('staff/report')
  if(query.isError)return <Notice error={query.error} retry={query.refetch}/>
  if(query.isPending)return <p role="status">Loading report…</p>
  const report=query.data
  return <>
    <div className="bar"><h2>Operations report</h2><div className="actions">
      <Link to="/staff/orders">Queue</Link><button disabled={query.isFetching} onClick={()=>query.refetch()}>Refresh</button>
    </div></div>
    {report.pending>0 && <p className="notice" role="status">Report delayed · {report.pending} pending events, {report.parked} awaiting manual replay.</p>}
    <div className="split">
      <article>
        {!report.counts.some(c=>c.count>0) && <p>No orders recorded yet.</p>}
        <table><caption>Current order counts</caption><thead><tr><th>Status</th><th>Orders</th></tr></thead>
          <tbody>{report.counts.map(row=><tr key={row.status}><th scope="row"><Status value={row.status}/></th><td>{row.count}</td></tr>)}</tbody>
        </table>
      </article>
      <aside className="bill"><small>SIMULATED PAID VALUE</small>
        <strong>{money(report.paidPaise)}</strong>
        <p>Includes paid, packed, shipped and delivered orders.</p>
        <p>As of {date(report.asOf)}</p>
      </aside>
    </div>
  </>
}

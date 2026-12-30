import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { read } from './api'
import { message, money, usePrivate, useShop, type Order } from './store'

type Review={stars:number;comment:string}
type ReturnCase={orderId:string;reason:string;state:string;totalPaise:number;refundId?:string}
type Support={reviewed:number[];returns:ReturnCase[]}
type Overview={
  shops:{id:number;name:string;pin:string}[]
  returns:ReturnCase[]
  reviews:(Review & {deviceId:number;orderId:string;model:string})[]
  refundedPaise:number
}
const reasons:Record<string,string>={DAMAGED:'Arrived damaged',INCORRECT:'Wrong item',FAULTY:'Device fault',OTHER:'Other'}

function useAction(){
  const {send,client}=useShop()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function run(path:string,method:string,data?:unknown){
    if(busy)return
    setBusy(true)
    setError('')
    try {
      await send(path,method,data)
      await client.invalidateQueries()
    } catch(e){setError(message(e))}
    finally{setBusy(false)}
  }
  return {busy,run,error}
}

export function Reviews({id}:{id:number}){
  const query=useQuery({queryKey:['reviews',id],queryFn:({signal})=>read<Review[]>('reviews/'+id,signal)})
  if(query.isError)return <button onClick={()=>query.refetch()}>Retry reviews</button>
  return <section className="shelf">
    <h2>Verified buyer reviews</h2>
    <p>Latest reviews for this model and processor. Individual refurbished units may differ.</p>
    {query.data?.length===0 && <p>No reviews yet.</p>}
    <div className="grid">{query.data?.map((r,i)=><article key={i}><b>{r.stars} / 5</b><p>{r.comment}</p></article>)}</div>
  </section>
}

export function Aftercare({order}:{order:Order}){
  const base='orders/'+order.id
  const query=usePrivate<Support>(base+'/support')
  const {busy,run,error}=useAction()
  if(query.isPending)return <p>Loading purchase details…</p>
  if(query.isError)return <button onClick={()=>query.refetch()}>Retry purchase details</button>
  const ticket=query.data.returns[0]
  return <section className="stack aftercare">
    <h3>Returns and reviews</h3>
    {error && <p role="alert">{error}</p>}
    {ticket?<div role="status"><b>Return · {ticket.state}</b>
      <p>{reasons[ticket.reason]} · {money(ticket.totalPaise)}</p>
      {ticket.refundId && <p>Simulated refund reference {ticket.refundId}. No funds moved.</p>}
    </div>:<form className="stack" onSubmit={e=>{
      e.preventDefault()
      const reason=new FormData(e.currentTarget).get('reason')
      if(confirm('Request a return for every device in this order?'))void run(base+'/returns','POST',{reason})
    }}>
      <label>Full order return<select required name="reason"><option value="">Select a reason</option>
        {Object.entries(reasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
      <button disabled={busy}>Request return · {money(order.totalPaise)}</button>
    </form>}
    {order.lines.map(item=>query.data.reviewed.includes(item.id)?<p key={item.id}>Review submitted · #{item.id}</p>:
      <details key={item.id}><summary>Review {item.model} · #{item.id}</summary>
        <form className="stack" onSubmit={e=>{
          e.preventDefault()
          const form=new FormData(e.currentTarget)
          void run(base+'/reviews/'+item.id,'POST',{stars:Number(form.get('stars')),comment:form.get('comment')})
        }}>
          <label>Rating<select name="stars">{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label>
          <label>Public review · leave out personal details<textarea required maxLength={500} name="comment"/></label>
          <button disabled={busy}>Publish review</button>
        </form>
      </details>)}
  </section>
}

export function Admin(){
  const query=usePrivate<Overview>('staff/admin')
  const {busy,run,error}=useAction()
  if(query.isPending)return <p>Loading operations…</p>
  if(query.isError)return <button onClick={()=>query.refetch()}>Retry operations</button>
  const {shops,returns,reviews,refundedPaise}=query.data
  function decisions(path:string){
    return <div className="actions">{['APPROVED','REJECTED'].map(state=>{
      const label=state==='APPROVED'?'Approve':'Reject'
      return <button key={state} disabled={busy} onClick={()=>{
        if(confirm(label+' this request?'))void run('staff/'+path,'PATCH',{state})
      }}>{label}</button>
    })}</div>
  }
  return <>
    <div className="bar"><h2>Marketplace operations</h2><Link to="/staff/report">Operations report</Link>
      <button onClick={()=>query.refetch()}>Refresh</button></div>
    {error && <p role="alert">{error}</p>}
    <div className="quote"><b>Simulated refunds · {money(refundedPaise)}</b><span>Sales reports show gross sales before refunds.</span></div>
    <div className="grid admin">
      <section><h3>Shop applications</h3>
        {!shops.length && <p>No applications pending.</p>}
        {shops.map(s=><article key={s.id}><b>{s.name}</b><p>#{s.id} · PIN {s.pin}</p>{decisions('shops/'+s.id)}</article>)}
      </section>
      <section><h3>Returns</h3>
        {!returns.length && <p>No return requests.</p>}
        {returns.map(r=><article key={r.orderId}>
          <Link to={'/staff/orders/'+r.orderId}>Order #{r.orderId.slice(0,8)}</Link>
          <p>{reasons[r.reason]} · {r.state}</p><b>{money(r.totalPaise)}</b>
          {r.state==='REQUESTED' && decisions('returns/'+r.orderId)}
          {r.state==='APPROVED' && <button disabled={busy} onClick={()=>{
            if(confirm('Confirm the full return was received and simulate a refund of '+money(r.totalPaise)+'?'))
              void run('staff/returns/'+r.orderId,'PATCH',{state:'REFUNDED'})
          }}>Confirm receipt & simulate refund</button>}
          {r.refundId && <p>Reference {r.refundId}</p>}
        </article>)}
      </section>
      <section><h3>Recent reviews</h3>
        {!reviews.length && <p>No public reviews.</p>}
        {reviews.map(r=><article key={r.orderId+':'+r.deviceId}><b>{r.model} · {r.stars}/5</b><p>{r.comment}</p>
          <button disabled={busy} onClick={()=>{
            if(confirm('Hide this review from the catalogue?'))void run('staff/reviews/'+r.orderId+'/'+r.deviceId,'DELETE')
          }}>Hide review</button></article>)}
      </section>
    </div>
  </>
}

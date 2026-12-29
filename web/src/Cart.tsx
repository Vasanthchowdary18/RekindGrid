import { specs } from "./api"
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from './api'
import { LocationPicker, initialAddress } from "./Location"
import { usePrivate, campus, type BuyerProfile, message, money, setGuest, useCart, useShop, type Line, type Result } from './store'

export function Notice({error,retry}:{error:unknown;retry?:()=>void}) {
  return <div className="notice" role="alert">{message(error)} {retry && <button onClick={retry}>Retry</button>}
    {error instanceof ApiError && error.status===401 && <Link to="/login">Sign in</Link>}</div>
}

export function Lines({items,remove}:{items:Line[];remove?:(id:number)=>void}) {
  return <div>{items.map(d=><div className="item" key={d.id}>
    <div><Link to={'/devices/'+d.id}>#{d.id} · {d.model}</Link>
      <p>{d.cpu} · {specs(d)}</p>
      <small>{d.grade} · {d.health}% battery health</small>
      {d.available===false && <p role="alert">Unavailable</p>}
      {d.quotedPaise!=null && d.quotedPaise!==d.pricePaise && <p role="alert">Price changed from {money(d.quotedPaise)}</p>}
    </div>
    <div><b>{money(d.pricePaise)}</b>{remove && <button type="button" aria-label={'Remove device '+d.id} onClick={()=>remove(d.id)}>Remove</button>}</div>
  </div>)}</div>
}

export function Add({ids,plan}:{ids:number[];plan?:string}) {
  const {cart,actor,replace,session}=useCart()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState<unknown>()
  const navigate=useNavigate()
  if(actor?.role==='STAFF') return null
  const current=cart?.items.map(d=>d.id)??[]
  if(!plan && current.includes(ids[0])) return <Link to="/cart">Already selected · View cart</Link>
  async function add() {
    if(plan && current.length && !window.confirm('Replace your current cart with devices '+ids.join(', ')+'?')) return
    setBusy(true)
    setError(null)
    try {
      await replace(plan?ids:[...current,...ids])
      if(plan) sessionStorage.setItem('lastPlan',plan)
      navigate('/cart')
    } catch(e) {setError(e)} finally {setBusy(false)}
  }
  return <>
    <button className="primary" disabled={busy||!cart||!session.data} onClick={add}>
      {busy?'Updating…':plan?'Add kit to cart':'Add to cart'}</button>
    {!!error && <Notice error={error}/>}
  </>
}

export function CartPage() {
  const {actor,cart,ids,local,remote,replace,session}=useCart()
  const [error,setError]=useState<unknown>()
  const [busy,setBusy]=useState(false)
  if (session.isPending) return <p role="status">Loading cart…</p>
  if (actor?.role==='STAFF') return <p>Sign in with a buyer account to shop.</p>
  if (remote.error || local.error) return <Notice error={remote.error||local.error} retry={()=>location.reload()}/>
  if (!cart) return <p role="status">Checking stock…</p>
  const available=cart.items.filter(d=>d.available).map(d=>d.id)
  const unavailable=available.length!==cart.items.length
  const changed=cart.items.some(d=>d.quotedPaise!=null && d.quotedPaise!==d.pricePaise)
  const guest=!!actor && ids.length>0
  const missing=local.data?.items.filter(d=>!d.available).map(d=>d.id)??[]
  const merge=[...new Set([...available,...ids.filter(id=>!missing.includes(id))])]
  async function update(next:number[],merging=false) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await replace(next)
      if (merging) setGuest([])
    } catch(e) {setError(e)} finally {setBusy(false)}
  }
  return <>
    <div className="bar"><h2>Your cart</h2><Link to="/devices">Continue shopping</Link></div>
    {!!error && <Notice error={error}/>}
    {guest && <section className="notice">
      <h3>Combine your guest selection?</h3>
      <p>Guest devices {ids.map(id=>'#'+id).join(', ')}</p>
      {!!missing.length && <p role="alert">Unavailable and excluded · {missing.join(', ')}</p>}
      <div className="actions">
        <button className="primary" disabled={busy||local.isFetching||!local.data||unavailable||changed||!merge.length}
          onClick={()=>update(merge,true)}>Combine available devices</button>
        <button disabled={busy} onClick={()=>setGuest([])}>Discard guest selection</button>
      </div>
    </section>}
    {cart.items.length===0 ? <p>Your cart is empty.</p> : <div className="split">
      <article><Lines items={cart.items} remove={id=>update(available.filter(n=>n!==id))}/>
        {unavailable && <p role="alert">Updating this cart removes unavailable devices.</p>}
      </article>
      <aside className="bill">
        <small>{cart.items.length} selected · Stock is unreserved</small>
        <strong>{money(cart.totalPaise)}</strong>
        {unavailable||changed ? <>
          <button disabled={busy} onClick={()=>update(available)}>Keep available devices at current prices</button>
          <Link to={'/planner'+(sessionStorage.getItem('lastPlan')||'')}>Replan kit</Link>
        </> : !guest && !busy && <Link className="primary" to={actor?'/checkout':'/login?next=/cart'}>
          {actor?'Continue to checkout':'Sign in to continue'} →</Link>}
        <button disabled={busy} onClick={()=>{if(confirm('Clear all devices from this cart?')) void update([])}}>Clear cart</button>
      </aside>
    </div>}
  </>
}

type Pending={key:string;cartVersion:number;addressCode:string}
export function Checkout() {
  const {actor,client,send}=useShop()
  const {cart,remote,ids}=useCart()
  const navigate=useNavigate()
  const storage='reservation:'+actor?.id
  const [pending,setPending]=useState<Pending|null>(()=>JSON.parse(sessionStorage.getItem(storage)||'null'))
  const profile=usePrivate<BuyerProfile>('profile')
  const saved=profile.data?.addresses??[]
  const [choice,setChoice]=useState<string>()
  const selected=choice??saved[0]??''
  const [manual,setManual]=useState(initialAddress)
  const address=selected||manual
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState<unknown>()
  async function reserve() {
    if(busy || (!pending && (!cart || !address))) return
    const request=pending??{key:crypto.randomUUID(),cartVersion:cart!.version,addressCode:address}
    const {key,...body}=request
    setBusy(true)
    setError(null)
    sessionStorage.setItem(storage,JSON.stringify(request))
    try {
      const result=await send<Result>('orders','POST',body,key)
      sessionStorage.removeItem(storage)
      void client.invalidateQueries()
      navigate('/orders/'+result.id+'/pay',{replace:true})
    } catch(e) {
      setError(e)
      if(e instanceof ApiError && e.status<500) {
        sessionStorage.removeItem(storage)
        setPending(null)
        await remote.refetch()
      } else setPending(request)
    } finally {setBusy(false)}
  }
  if (remote.error && !pending) return <Notice error={remote.error} retry={remote.refetch}/>
  if (!cart && !pending) return <p>Loading checkout…</p>
  const stale=!!ids.length||!cart?.items.length||cart.items.some(d=>!d.available||d.pricePaise!==d.quotedPaise)
  return <>
    <h2>Reserve devices</h2>
    {!!error && <Notice error={error}/>}
    {pending ? <article><h3>Reservation response unknown</h3>
      <p>Check your orders or recover the original request with the same reference.</p>
      <div className="actions"><Link to="/orders">My orders</Link><button disabled={busy} onClick={reserve}>Recover reservation</button></div>
    </article> : stale ? <div className="actions"><p>Review your selection before reserving.</p><Link to="/cart">Review cart</Link></div> :
    <div className="split">
      <article><Lines items={cart!.items}/></article>
      <aside className="bill">
        {saved.length>0 && <label>Saved destinations
          <select value={selected} onChange={e=>{setChoice(e.target.value);setManual(initialAddress())}}>
            {saved.map(code=><option key={code} value={code}>{campus(code)}</option>)}
            <option value="">Use another location</option>
          </select>
        </label>}
        {profile.isPending ? <p>Loading destinations…</p> : selected ? <p>{campus(selected)}</p> : <LocationPicker onChange={setManual}/> }
        <Link to="/profile">Manage destinations</Link>
        {address && <p>{address.startsWith('SHOP_')?'Estimated pickup within 1 day':'Estimated delivery within 4 days'} after simulated payment. No delivery fee.</p>}
        <strong>{money(cart!.totalPaise)}</strong>
        <p>We’ll hold these exact devices for ten minutes. If you cancel or time runs out before simulated approval, they return to the catalogue.</p>
        <button className="primary" disabled={busy||profile.isPending||!address} onClick={reserve}>{busy?'Reserving…':'Reserve for 10 minutes'}</button>
        <Link to="/cart">Edit cart</Link>
      </aside>
    </div>}
  </>
}

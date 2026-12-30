import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { read } from './api'
import { areas } from './Location'
import { message, money, usePrivate, useShop } from './store'

type Shop={id:number;name:string;pin:string;units:number;demo:boolean;approval:string}
type Unit={id:number;model:string;cpu:string;pricePaise:number;listed:boolean;locked:boolean;version:number}
type Dashboard={shops:Shop[];inventory:Unit[]}

export function useDirectory(){
  return useQuery({queryKey:['shops'],queryFn:({signal})=>read<Shop[]>('shops',signal)})
}

function Pins(){
  return <>{Object.entries(areas).map(([pin,area])=><option value={pin} key={pin}>{area} · {pin}</option>)}</>
}

export function Shops(){
  const directory=useDirectory()
  const [params,set]=useSearchParams()
  const pin=params.get('pin')??sessionStorage.getItem('areaPin')??''
  const shops=directory.data?.filter(s=>!pin||s.pin===pin)
  return <>
    <div className="bar"><h2>Local shops</h2><Link to="/seller">Manage a shop →</Link></div>
    <p>Browse simulated inventory by PIN. Seller listings are unverified. Pickup uses the demo hub for the selected area.</p>
    <div className="areaPicker">
      <label>Filter by area<select value={pin} onChange={e=>set({pin:e.target.value})}>
        <option value="">All areas</option><Pins/>
      </select></label>
      {areas[pin] && <a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query=laptop+shops+'+pin+'+India'}>Independent shops on Maps ↗</a>}
    </div>
    {directory.isPending?<p>Loading shops…</p>:directory.isError?<button onClick={()=>directory.refetch()}>Retry shops</button>:
      !shops?.length?<Link to="/shops?pin=">No matching shops. Show all areas</Link>:
      <div className="grid">{shops.map(s=><article className="stack" key={s.id}>
        <small>{s.demo?'SAMPLE SHOP':'SELLER LISTING'} · {s.pin}</small>
        <h3>{s.name}</h3><p>{areas[s.pin]}</p>
        <Link to={'/devices?shop='+s.id}>Browse {s.units} available laptops →</Link>
      </article>)}</div>}
  </>
}

function StockRow({unit,busy,update}:{unit:Unit;busy:boolean;update:(price:number,listed:boolean)=>void}){
  const [price,setPrice]=useState(String(unit.pricePaise/100))
  return <article className="stack">
    <small>#{unit.id} · {unit.locked?'Reserved or sold':unit.listed?'Listed':'Paused'}</small>
    <b>{unit.model} · {unit.cpu}</b>
    <Link to={'/devices/'+unit.id}>View listing · {money(unit.pricePaise)}</Link>
    {!unit.locked && <>
      <form className="stack" onSubmit={e=>{e.preventDefault();update(Number(price),unit.listed)}}>
        <label>Price in rupees<input type="number" min={1} max={10000000} required value={price} onChange={e=>setPrice(e.target.value)}/></label>
        <button disabled={busy||Number(price)===unit.pricePaise/100}>Save price</button>
      </form>
      <button disabled={busy} onClick={()=>update(unit.pricePaise/100,!unit.listed)}>{unit.listed?'Pause listing':'Relist laptop'}</button>
    </>}
  </article>
}

export function Seller(){
  const dashboard=usePrivate<Dashboard>('profile/shop')
  const {send,client}=useShop()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  const shop=dashboard.data?.shops[0]
  async function save(path:string,body:unknown,form?:HTMLFormElement){
    if(busy)return
    setBusy(true);setError('');setStatus('')
    try{
      const result=await send<number|boolean>('profile/shop'+path,path.startsWith('/units/')?'PUT':'POST',body)
      form?.reset()
      setStatus(typeof result==='number'?'Published laptop #'+result:'Shop updated.')
      await client.invalidateQueries()
    }catch(e){setError(message(e));await dashboard.refetch()}
    finally{setBusy(false)}
  }
  if(dashboard.isPending)return <p>Loading shop…</p>
  if(dashboard.isError)return <button onClick={()=>dashboard.refetch()}>Retry dashboard</button>
  return <>
    <div className="bar"><h2>{shop?.name||'Open a demo shop'}</h2><Link to="/shops">Local shops</Link></div>
    <p role="status">{status}</p>{error&&<p role="alert">{error}</p>}
    {!shop?<form className="account" onSubmit={e=>{
      e.preventDefault()
      void save('',Object.fromEntries(new FormData(e.currentTarget)))
    }}>
      <p>Your shop name and service area will appear publicly after staff approval in this demo. Use a fictional shop name. One shop per account.</p>
      <label>Shop name<input required maxLength={64} name="name" pattern=".*\S.*"/></label>
      <label>Shop area<select required name="pin"><option value="">Choose an area</option><Pins/></select></label>
      <button className="primary" disabled={busy}>Create demo shop</button>
    </form>:shop.approval!=='APPROVED'?<article>
      <h3>{shop.approval==='PENDING'?'Awaiting staff approval':'Shop application declined'}</h3>
      <p>{areas[shop.pin]} · {shop.pin}. Only approved shops can publish inventory.</p>
      <button onClick={()=>dashboard.refetch()}>Refresh application</button>
    </article>:<>
      <div className="bar"><b>{areas[shop.pin]} · {shop.pin}</b><Link to={'/devices?shop='+shop.id}>{shop.units} live listings →</Link></div>
      <details className="listingForm"><summary>List a laptop</summary>
        <form className="filters" onSubmit={e=>{
          e.preventDefault()
          const data=new FormData(e.currentTarget)
          const values=Object.fromEntries(data)
          void save('/units',{...values,ram:Number(values.ram),ssd:Number(values.ssd),health:Number(values.health),price:Number(values.price)},e.currentTarget)
        }}>
          <label>Brand<input name="brand" required pattern="[a-zA-Z0-9\-]+" maxLength={40} placeholder="Dell"/></label>
          <label>Model<input name="model" required maxLength={100} placeholder="Latitude 5420"/></label>
          <label>Processor<input name="cpu" required maxLength={100} placeholder="Intel Core i5"/></label>
          <label>RAM (GB)<input name="ram" required type="number" min={1} max={512}/></label>
          <label>SSD (GB)<input name="ssd" required type="number" min={1} max={32768}/></label>
          <label>Battery health (%)<input name="health" required type="number" min={0} max={100}/></label>
          <label>Condition<select name="grade"><option>Excellent</option><option>Good</option></select></label>
          <label>Price (₹)<input name="price" required type="number" min={1} max={10000000}/></label>
          <button className="primary" disabled={busy}>Publish one unit</button>
        </form>
      </details>
      <h3>Inventory · {dashboard.data.inventory.length}</h3>
      <p>Each listing represents one laptop. Reserved and sold units are locked.</p>
      <div className="grid">{dashboard.data.inventory.map(u=><StockRow key={u.id+':'+u.version} unit={u} busy={busy}
        update={(price,listed)=>save('/units/'+u.id,{price,listed,version:u.version})}/>)}</div>
    </>}
  </>
}

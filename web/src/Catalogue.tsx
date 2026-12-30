import { useState } from 'react'
import { LocationPicker } from "./Location"
import { specs } from "./api"
import { Link, useParams, useSearchParams, useLocation } from 'react-router-dom'
import { ApiError, useDevice, useDevices, type Device } from './api'

import { Reviews } from './Operations'
import { useDirectory } from './Shops'
import { SaveLaptop, useDiscovery } from './Discovery'
import { Add } from './Cart'
import { money } from './store'

export function Laptop({id=101}:{id?:number}) {
  return <div className="art" aria-hidden="true">
    <div className="lid"><div className={'screen tone'+Math.floor((id-101)/4)%3}/></div>
    <div className="base"/>
  </div>
}

function Cards({items,compare,toggle}:{items:Device[];compare?:Device[];toggle?:(u:Device)=>void}) {
  const location = useLocation()
  return <div className="grid products">{items.map(u=><article key={u.id}>
    <Link className="card" to={'/devices/'+u.id} state={{from:location.pathname+location.search}}>
      <div className="photo"><small>{u.brand?.toUpperCase()} · #{u.id}</small><Laptop id={u.id}/></div>
      <h3>{u.model}</h3>
      {u.shopName && <p>{u.shopName} · {u.shopPin}</p>}
      {u.gpu && <p>{u.gpu}</p>}
      <div>{u.cpu} · {specs(u)}</div>
      <p>{u.health}% battery health · {u.grade}</p>
      <div className="bar"><strong>{money(u.pricePaise)}</strong><span>View details ↗</span></div>
    </Link>
    <div className="actions">
      {u.available?<Add ids={[u.id]}/>:<b>Unavailable</b>}
      <SaveLaptop id={u.id}/>
      {toggle && compare && <button aria-pressed={compare.some(d=>d.id===u.id)}
        disabled={compare.length===3&&!compare.some(d=>d.id===u.id)}
        onClick={()=>toggle(u)}>{compare.some(d=>d.id===u.id)?'Remove comparison':'Compare'}</button>}
    </div>
  </article>)}</div>
}

function Retry({retry}:{retry:()=>void}) {
  return <p role="alert">Couldn’t load the catalogue. <button onClick={retry}>Try again</button></p>
}

const collections = [
  ['Everyday essentials','Up to ₹30,000','maxPrice=30000&ram=8'],
  ['Work & study','16 GB RAM or more','ram=16&ssd=512'],
  ['Gaming','GeForce RTX graphics','q=geforce+rtx'],
  ['Large storage','1 TB SSD or more','ssd=1024']
]

function Shelf({title,filter,exclude}:{title:string;filter:string;exclude?:number}) {
  const query=useDevices(filter+'&size='+(exclude?4:3))
  const items=query.data?.items.filter(d=>d.id!==exclude).slice(0,3)
  if(query.isError) return <Retry retry={query.refetch}/>
  if(!items) return <p role="status">Loading laptops…</p>
  if(!items.length) return null
  return <section className="shelf">
    <div className="bar"><h2>{title}</h2><Link to={'/devices?'+filter}>View all →</Link></div>
    <Cards items={items}/>
  </section>
}

function Personal({full=false}:{full?:boolean}) {
  const {actor,library,change,busy,error}=useDiscovery()
  if(actor?.role!=='BUYER')return null
  if(library.isError)return <button onClick={()=>library.refetch()}>Retry wishlist</button>
  if(!library.data)return full?<p>Loading wishlist…</p>:null
  const {saved,recent,suggested}=library.data
  return <>
    {full && <section className="shelf"><h2>Wishlist · {saved.length}</h2>
      {saved.length?<Cards items={saved}/>:<Link to="/devices">Browse laptops to save your first pick →</Link>}
    </section>}
    {!!suggested.length && <section className="shelf"><h2>Recommended for you</h2>
      <p>Based on the brand, RAM and price of your latest saved or viewed laptop.</p>
      <Cards items={suggested}/>
    </section>}
    {!!recent.length && <section className="shelf">
      <div className="bar"><h2>Recently viewed</h2>
        {full?<button disabled={busy} onClick={()=>change('recent','DELETE')}>Clear history</button>:<Link to="/wishlist">See all →</Link>}
      </div>
      {error && <p role="alert">{error}</p>}
      <Cards items={full?recent:recent.slice(0,3)}/>
    </section>}
  </>
}

export function Wishlist(){return <Personal full/>}

export function Home() {
  return <>
    <section className="hero">
      <div><small>REFURBISHED LAPTOPS &nbsp; / &nbsp; INDIA</small>
        <h1>One laptop or<br/>a whole lab?</h1>
        <div className="actions">
          <Link to="/devices">Shop laptops ↘</Link>
          <Link to="/planner">Build a lab kit ↘</Link>
        </div>
      </div><Laptop/>
    </section>
    <nav className="collections" aria-label="Shop by need">
      {collections.map(([name,detail,filter])=><Link key={name} to={'/devices?'+filter}>
        <span>{name} ↗</span><small>{detail}</small>
      </Link>)}
    </nav>
    <nav className="brandRow" aria-label="Shop by brand">
      {['Dell','Lenovo','HP','ASUS','Acer','Apple','MSI','Samsung'].map(name=>
        <Link key={name} to={'/devices?brand='+name.toLowerCase()}>{name}</Link>)}
    </nav>
    <LocationPicker/>
    <Personal/>
    <Shelf title="16 GB+ laptops with SSDs" filter="ram=16&ssd=512"/>
    <Shelf title="₹30,000 or less" filter="maxPrice=30000&ram=8&sort=high"/>
    <Shelf title="GeForce RTX laptops" filter="q=geforce+rtx"/>
  </>
}

export function Catalogue() {
  const [compare,setCompare]=useState<Device[]>([])
  function toggle(device:Device) {
    setCompare(prev=>prev.some(d=>d.id===device.id)?prev.filter(d=>d.id!==device.id):[...prev,device].slice(0,3))
  }
  const [params,set] = useSearchParams()
  const directory=useDirectory()
  const query = useDevices(params.toString())
  const page = query.data?.page ?? 0
  function change(key:string,value:string) {
    const next = new URLSearchParams(params)
    next.delete('page')
    if(value) next.set(key,value)
    else next.delete(key)
    set(next,{replace:key==='q'})
  }
  return <>
    <div className="bar"><h2>Shop laptops</h2><button onClick={()=>set({})}>Reset filters</button></div>
    <LocationPicker/>
    {compare.length>0 && <section>
      <div className="bar"><h3>Compare laptops · {compare.length} of 3</h3>
        <button onClick={()=>setCompare([])}>Clear comparison</button></div>
      <div className="grid">{compare.map(d=><article key={d.id}>
        <Link to={'/devices/'+d.id}>{d.model}</Link>
        <p><strong>{money(d.pricePaise)}</strong></p>
        <p>{d.cpu} · {specs(d)}</p>
        <p>{d.gpu||'Graphics unknown'} · {d.screen||'Display unknown'} · {d.os||'OS unknown'}</p>
        <p>{d.grade} · {d.health}% battery</p>
        <button onClick={()=>toggle(d)}>Remove #{d.id}</button>
      </article>)}</div>
    </section>}
    <div className="filters">
      <label>Search<input type="search" placeholder="Model, CPU, GPU or ID" maxLength={60}
        value={params.get('q')??''} onChange={e=>change('q',e.target.value)}/></label>
      <label>Brand<select value={params.get('brand')??''} onChange={e=>change('brand',e.target.value)}>
        <option value="">All brands</option>
        {'acer agb air alienware apple asus avita axl binai cenava champion chuwi coconics colorful datamini dell gigabyte google hcl honor hp huawei i-life iball infinix jio lenovo lg lifedigital micromax microsoft motorola msi ninkear nokia primebook razer reach realme red samsung sony tecno thomson toshiba ultimus wings xiaomi yepo zebronics'.split(' ').map(b=>
          <option key={b} value={b}>{b.toUpperCase()}</option>)}
      </select></label>
      <label>Shop<select value={params.get('shop')??''} onChange={e=>change('shop',e.target.value)}>
        <option value="">All shops</option>
        {directory.data?.map(s=><option key={s.id} value={s.id}>{s.name} · {s.pin}</option>)}
      </select></label>
      <label>Condition<select value={params.get('grade')??''} onChange={e=>change('grade',e.target.value)}>
        <option value="">Any grade</option><option>Good</option><option>Excellent</option>
      </select></label>
      <label>Maximum price (₹)<input type="number" min="0" max="10000000" placeholder="Any budget"
        value={params.get('maxPrice')??''} onChange={e=>{if(e.target.validity.valid)change('maxPrice',e.target.value)}}/></label>
      <label>Minimum SSD<select value={params.get('ssd')??''} onChange={e=>change('ssd',e.target.value)}>
        <option value="">Any drive</option>{[128,256,512,1024,2048].map(n=><option key={n} value={n}>{n} GB</option>)}
      </select></label>
      <label>Sort by<select value={params.get('sort')??''} onChange={e=>change('sort',e.target.value)}>
        <option value="">Lowest price</option><option value="high">Highest price</option>
        <option value="ram">Most RAM</option><option value="battery">Best battery health</option>
      </select></label>
      <label>Minimum RAM<select value={params.get('ram')??''} onChange={e=>change('ram',e.target.value)}>
        <option value="">Any</option>{[8,16,32].map(n=><option key={n} value={n}>{n} GB</option>)}
      </select></label>
      <label>Minimum battery health<input type="number" min="0" max="100" placeholder="0%"
        value={params.get('health')??''} onChange={e=>{if(e.target.validity.valid)change('health',e.target.value)}}/></label>
    </div>
    {query.isError ? <Retry retry={query.refetch}/> : query.isPending ? <p role="status">Loading laptops…</p> :
      !query.data.items.length ? <p role="status">No laptops match this selection. <button onClick={()=>set({})}>Show all</button></p> :
      <>
        <p role="status">{query.data.total} available · Page {page+1} of {Math.ceil(query.data.total/query.data.size)}</p>
        <Cards items={query.data.items} compare={compare} toggle={toggle}/>
        {query.data.total>query.data.size && <nav className="bar pages" aria-label="Catalogue pages">
          <button disabled={!page} onClick={()=>change('page',String(page-1))}>← Previous</button>
          <span>{page+1} of {Math.ceil(query.data.total/query.data.size)}</span>
          <button disabled={(page+1)*query.data.size>=query.data.total} onClick={()=>change('page',String(page+1))}>Next →</button>
        </nav>}
      </>}
  </>
}

export function Passport() {
  const from = useLocation().state?.from
  const {id} = useParams()
  const query = useDevice(id??'')
  if(query.isPending) return <p role="status">Loading device…</p>
  if(query.isError) return query.error instanceof ApiError && [400,404].includes(query.error.status)
    ? <p>Device not found. <Link to="/devices">Browse laptops</Link></p> : <Retry retry={query.refetch}/>
  const u = query.data
  return <><section className="passport">
    <div className="photo"><Laptop id={u.id}/></div>
    <div>
      <small>DEVICE PASSPORT &nbsp; / &nbsp; #{u.id}</small><h2>{u.model}</h2>
      <div className="bar"><strong>{money(u.pricePaise)}</strong><b>{u.available?'Available':'Unavailable'}</b></div>
      <dl>{Object.entries({'Processor':u.cpu,'Memory & storage':specs(u),
        ...(u.gpu?{'Graphics':u.gpu}:{}),...(u.os?{'OS':u.os}:{}),...(u.screen?{'Display (inches)':u.screen}:{}),
        'Battery health':u.health+'%','Cosmetic grade':u.grade}).map(([key,value])=>
          <div key={key} className="bar"><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      {u.shopId && <Link to={'/devices?shop='+u.shopId}>{u.shopName} · {u.shopPin} →</Link>}
      <LocationPicker/>
      <p>Cosmetic grade describes visible wear. Excellent shows fewer marks than Good. Battery health and grades are simulated for this demo.</p>
      <div className="actions">
        {u.available && <Add ids={[u.id]}/>}
        <SaveLaptop id={u.id} viewed/>
        <Link to={from || '/devices'}>{from?.startsWith('/planner/result')?'Back to kit':from==='/'?'Back to home':'Back to catalogue'}</Link>
      </div>
    </div>
  </section>
  <Reviews id={u.id}/>
  {u.brand && <Shelf title={'More from '+u.brand.toUpperCase()} filter={'brand='+encodeURIComponent(u.brand)} exclude={u.id}/>}
  </>
}

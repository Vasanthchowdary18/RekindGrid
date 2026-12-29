import { Link, useParams, useSearchParams, useLocation } from 'react-router-dom'
import { ApiError, useDevice, useDevices, type Device } from './api'

import { Add } from './Cart'
import { money } from './store'

export function Laptop({id=101}:{id?:number}) {
  return <div className="art" aria-hidden="true">
    <div className="lid"><div className={'screen tone'+Math.floor((id-101)/4)%3}/></div>
    <div className="base"/>
  </div>
}

function Cards({items}:{items:Device[]}) {
  const location = useLocation()
  return <div className="grid">{items.map(u=><article key={u.id}>
    <Link className="card" to={'/devices/'+u.id} state={{from:location.pathname+location.search}}>
      <div className="photo"><small>#{u.id}</small><Laptop id={u.id}/></div>
      <h3>{u.model}</h3>
      <div>{u.cpu} · {u.ramGb} GB RAM · {u.ssdGb} GB SSD</div>
      <p>{u.health}% battery health · {u.grade}</p>
      <div className="bar"><strong>{money(u.pricePaise)}</strong><span>View details ↗</span></div>
    </Link>
  </article>)}</div>
}

function Retry({retry}:{retry:()=>void}) {
  return <p role="alert">Couldn’t load the catalogue. <button onClick={retry}>Try again</button></p>
}

export function Home() {
  const query = useDevices('size=3')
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
    <div className="bar"><h2>Available laptops</h2><Link to="/devices">View all →</Link></div>
    {query.isError ? <Retry retry={query.refetch}/> : query.isPending ? <p role="status">Loading laptops…</p> :
      query.data.total ? <Cards items={query.data.items}/> : <p>No devices are currently available.</p>}
  </>
}

export function Catalogue() {
  const [params,set] = useSearchParams()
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
    <div className="filters">
      <label>Search<input type="search" placeholder="Model, CPU or device ID" maxLength={60}
        value={params.get('q')??''} onChange={e=>change('q',e.target.value)}/></label>
      <label>Minimum RAM<select value={params.get('ram')??''} onChange={e=>change('ram',e.target.value)}>
        <option value="">Any</option>{[8,16,32].map(n=><option key={n} value={n}>{n} GB</option>)}
      </select></label>
      <label>Minimum battery health<input type="number" min="0" max="100" placeholder="0%"
        value={params.get('health')??''} onChange={e=>{if(e.target.validity.valid)change('health',e.target.value)}}/></label>
    </div>
    {query.isError ? <Retry retry={query.refetch}/> : query.isPending ? <p role="status">Loading laptops…</p> :
      !query.data.items.length ? <p role="status">No laptops match this selection. <button onClick={()=>set({})}>Show all</button></p> :
      <>
        <p role="status">{query.data.total} available · Lowest price first</p>
        <Cards items={query.data.items}/>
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
  return <section className="passport">
    <div className="photo"><Laptop id={u.id}/></div>
    <div>
      <small>DEVICE PASSPORT &nbsp; / &nbsp; #{u.id}</small><h2>{u.model}</h2>
      <div className="bar"><strong>{money(u.pricePaise)}</strong><b>{u.available?'Available':'Unavailable'}</b></div>
      <dl>{Object.entries({'Processor':u.cpu,'Memory':u.ramGb+' GB','Storage':u.ssdGb+' GB SSD',
        'Battery health':u.health+'%','Cosmetic grade':u.grade}).map(([key,value])=>
          <div key={key} className="bar"><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      <p>Cosmetic grade describes visible wear. Excellent shows fewer marks than Good. Battery health is measured separately.</p>
      <div className="actions">
        {u.available && <Add ids={[u.id]}/>}
        <Link to={from || '/devices'}>{from?.startsWith('/planner/result')?'Back to kit':from==='/'?'Back to home':'Back to catalogue'}</Link>
      </div>
    </div>
  </section>
}

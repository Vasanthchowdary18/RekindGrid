import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { read, type Device } from './api'
import { money } from './store'

export function ShopSearch() {
  const location=useLocation()
  const navigate=useNavigate()
  const [input,setInput]=useState('')
  const [term,setTerm]=useState('')
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    setOpen(false)
    setInput(location.pathname==='/devices'?new URLSearchParams(location.search).get('q')||'':'')
  },[location.pathname,location.search])
  useEffect(()=>{
    const timer=setTimeout(()=>setTerm(input.trim()),250)
    return ()=>clearTimeout(timer)
  },[input])
  const active=open && term.length>=2 && term===input.trim()
  const results=useQuery({
    queryKey:['suggestions',term], enabled:active, staleTime:15000,
    queryFn:({signal})=>read<{items:Device[],total:number}>('devices?size=4&q='+encodeURIComponent(term),signal)
  })
  const destination='/devices'+(input.trim()?'?q='+encodeURIComponent(input.trim()):'')
  return <form role="search" className="shopSearch"
    onSubmit={e=>{e.preventDefault();setOpen(false);navigate(destination)}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
    onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}>
    <input aria-label="Search all laptops" autoComplete="off" placeholder="Search laptops, processors or graphics"
      maxLength={60} value={input} onFocus={()=>setOpen(true)}
      onChange={e=>{setInput(e.target.value);setOpen(true)}}/>
    <button aria-label="Search catalogue"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg></button>
    {active && results.data && <div className="suggestions">
      {results.data.items.map(d=><Link key={d.id} to={'/devices/'+d.id} state={{from:destination}} onClick={()=>setOpen(false)}>
        <span>{d.model}<small>{d.cpu}</small></span><b>{money(d.pricePaise)}</b>
      </Link>)}
      {results.data.total ? <Link to={destination} onClick={()=>setOpen(false)}>View all {results.data.total} results →</Link>
        : <p>No matches. Try a shorter model name.</p>}
    </div>}
  </form>
}

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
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
  const searchInput=useRef<HTMLInputElement>(null)
  const suggestions=useRef<HTMLDivElement>(null)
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
  function handleKey(event:KeyboardEvent<HTMLFormElement>) {
    if(event.nativeEvent.isComposing) return
    if(event.key==='Escape') {
      searchInput.current?.focus()
      setOpen(false)
      return
    }
    if(event.key!=='ArrowDown' && event.key!=='ArrowUp') return
    const links=Array.from(suggestions.current?.querySelectorAll('a') ?? [])
    if(event.target===searchInput.current) {
      if(event.key!=='ArrowDown' || input.trim().length<2) return
      event.preventDefault()
      setOpen(true)
      links[0]?.focus()
      return
    }
    const index=links.indexOf(event.target as HTMLAnchorElement)
    if(index<0) return
    event.preventDefault()
    if(event.key==='ArrowDown') links[index+1]?.focus()
    else if(index===0) searchInput.current?.focus()
    else links[index-1].focus()
  }
  return <form role="search" className="shopSearch"
    onSubmit={e=>{e.preventDefault();setOpen(false);navigate(destination)}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
    onKeyDown={handleKey}>
    <input aria-label="Search all laptops" autoComplete="off" placeholder="Search laptops, processors or graphics"
      ref={searchInput} maxLength={60} value={input} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
      onChange={e=>{setInput(e.target.value);setOpen(true)}}/>
    <button aria-label="Search catalogue"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg></button>
    {active && results.data && <div className="suggestions" ref={suggestions}>
      {results.data.items.map(d=><Link key={d.id} to={'/devices/'+d.id} state={{from:destination}} onClick={()=>setOpen(false)}>
        <span>{d.model}<small>{d.cpu}</small></span><b>{money(d.pricePaise)}</b>
      </Link>)}
      {results.data.total ? <Link to={destination} onClick={()=>setOpen(false)}>View all {results.data.total} results →</Link>
        : <p>No matches. Try a shorter model name.</p>}
    </div>}
  </form>
}

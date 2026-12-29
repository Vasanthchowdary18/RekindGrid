import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { type Device, ApiError } from './api'
import { message,useShop,usePrivate } from './store'

type Library={saved:Device[];recent:Device[];suggested:Device[]}
const path='profile/discovery'

export function useDiscovery(){
  const {actor,client,send}=useShop()
  const library=usePrivate<Library>(path,actor?.role==='BUYER')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function change(target:string,method:string){
    setBusy(true);setError('')
    try{
      await send(path+'/'+target,method,undefined)
      await client.invalidateQueries({queryKey:['private',actor?.id,path]})
    }catch(e){
      setError(e instanceof ApiError && e.code==='WISHLIST_FULL'?'Your wishlist holds 100 items. Remove one to save another.':message(e))
    }finally{setBusy(false)}
  }
  return {actor,library,change,error,busy}
}

export function SaveLaptop({id,viewed=false}:{id:number;viewed?:boolean}){
  const {actor,library,change,error,busy}=useDiscovery()
  const buyer=actor?.role==='BUYER'?actor.id:null
  useEffect(()=>{
    if(buyer && viewed)void change('recent/'+id,'PUT')
  },[buyer,viewed,id])
  if(!actor)return <Link to={'/login?next=/devices/'+id}>Sign in to save</Link>
  if(!buyer)return null
  const saved=library.data?.saved.some(d=>d.id===id)
  return <>
    <button disabled={busy||!library.data} aria-pressed={!!saved}
      onClick={()=>change('saved/'+id,saved?'DELETE':'PUT')}>{saved?'♥ Saved':'♡ Save'}</button>
    {library.isError && <button onClick={()=>library.refetch()}>Retry wishlist</button>}
    {error && <p role="alert">{error}</p>}
  </>
}

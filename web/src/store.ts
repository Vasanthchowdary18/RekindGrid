import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ApiError, read, useSession, type Device } from './api'

export const money = (paise:number) => '₹'+(paise/100).toLocaleString('en-IN',{maximumFractionDigits:2})
export const date = (value:string) => new Date(value).toLocaleString('en-IN',{
  timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'
})+' IST'
export { campus } from './Location'
export type BuyerProfile={displayName:string;version:number;googleLinked:boolean;passwordEnabled:boolean;addresses:string[]}
export type Line = Device & {quotedPaise?:number}
export type Cart = {version:number;items:Line[];totalPaise:number}
export type Summary = {
  id:string; status:string; version:number; deviceCount:number; createdAt:string
  totalPaise:number; expiresAt:string; addressCode:string
}
export type Order = Summary & {
  payments:{id:string;method:string;outcome:string;createdAt:string}[]
  lines:Line[];serverTime:string;events:{seq:number;status:string;createdAt:string}[]
}
export type Result = {id:string;status:string;outcome?:string}
export const paid = ['PAID','PACKED','SHIPPED','DELIVERED']
export function message(e:unknown) {
  if (!(e instanceof ApiError)) return 'Connection interrupted. Check your connection and try again.'
  const reason:Record<string,string> = {
    ALREADY_PROCESSED:'Already processed. Refresh to see the current status.',
    CART_CHANGED:'Your cart changed elsewhere. Review the latest selection.',
    STOCK_CHANGED:'Stock or price changed for '+e.ids.map(id=>'#'+id).join(', ')+'. Review your cart.',
    ORDER_CHANGED:'This order changed. Review its latest status.',
    KEY_REUSED:'This request was already used. Check My orders before trying again.',
    EMPTY_CART:'Your cart is empty.'
  }
  const fallback:Record<number,string> = {
    401:'Your session expired. Sign in again.',403:'Access denied or session expired. Refresh and sign in again.',
    404:'We couldn’t find this order.',409:'The selection or order changed. Refresh to continue.',
    422:'Check your selection and try again.'
  }
  return (reason[e.code] || fallback[e.status] || 'Service unavailable. Please try again.')+
    (e.requestId?' Reference '+e.requestId:'')
}

export function useShop() {
  const session = useSession()
  const client = useQueryClient()
  const actor = session.data?.actor
  async function send<T>(path:string,method:string,body:unknown,key?:string):Promise<T> {
    if (!session.data) throw new ApiError(401)
    const response = await fetch('/api/v1/'+path,{
      method,headers:{'Content-Type':'application/json','X-CSRF-TOKEN':session.data.csrfToken,
        ...(key?{'Idempotency-Key':key}:{})},body:JSON.stringify(body)
    })
    if (!response.ok) {
      if ([401,403].includes(response.status)) await session.refetch()
      const data = await response.json().catch(()=>({}))
      throw new ApiError(response.status,data.code,data.deviceIds,response.headers.get('X-Request-ID')||'')
    }
    return response.json()
  }
  return {actor,session,send,client}
}

export function usePrivate<T>(path:string,enabled=true) {
  const {actor}=useShop()
  return useQuery({queryKey:['private',actor?.id,path],enabled:!!actor && enabled,gcTime:0,
    queryFn:({signal})=>read<T>(path,signal)})
}

export function guestIds():number[] {
  try {
    const ids:unknown=JSON.parse(sessionStorage.getItem('guestDeviceIds')||'[]')
    return Array.isArray(ids)?[...new Set(ids.filter(n=>Number.isSafeInteger(n)&&n>0))].slice(0,24):[]
  } catch { return [] }
}
export function setGuest(ids:number[]) {
  if(ids.length) sessionStorage.setItem('guestDeviceIds',JSON.stringify(ids))
  else sessionStorage.removeItem('guestDeviceIds')
  window.dispatchEvent(new Event('guest-cart'))
}
function subscribe(cb:()=>void) {
  window.addEventListener('guest-cart',cb)
  return ()=>window.removeEventListener('guest-cart',cb)
}
export function useCart() {
  const {actor,session,send,client}=useShop()
  const guestKey=useSyncExternalStore(subscribe,()=>sessionStorage.getItem('guestDeviceIds'))
  const ids=guestIds()
  const local=useQuery({queryKey:['guest',guestKey],enabled:ids.length>0 && actor?.role!=='STAFF',
    queryFn:async ({signal})=>{
      const items=await Promise.all(ids.map(id=>read<Device>('devices/'+id,signal)))
      return {items,totalPaise:items.reduce((n,d)=>n+d.pricePaise,0),version:0} as Cart
    }})
  const remote=usePrivate<Cart>('cart',actor?.role==='BUYER')
  const cart=actor?remote.data:ids.length?local.data:{items:[],version:0,totalPaise:0} as Cart
  async function replace(deviceIds:number[]) {
    if(!cart || !session.data || session.isError) throw new ApiError(503)
    if(actor) {
      try {
        const updated=await send<Cart>('cart','PUT',{deviceIds,expectedVersion:cart.version})
        client.setQueryData(['private',actor.id,'cart'],updated)
      } catch(e) {
        if(e instanceof ApiError && e.status===409) await remote.refetch()
        throw e
      }
    } else {
      const items=await Promise.all(deviceIds.map(id=>read<Device>('devices/'+id,new AbortController().signal)))
      const old=new Set(cart.items.map(d=>d.id))
      const missing=items.filter(d=>!d.available && !old.has(d.id))
      if(missing.length) throw new ApiError(409,'STOCK_CHANGED',missing.map(d=>d.id))
      setGuest(deviceIds)
      await client.invalidateQueries({queryKey:['guest']})
    }
  }
  return {cart,actor,local,remote,ids,replace,session}
}

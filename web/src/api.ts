import { useQuery } from '@tanstack/react-query'

export type Session = {
  firebase: null | {apiKey:string; authDomain:string; projectId:string; appId:string}
  actor: null | {id: string; email: string; role: 'BUYER' | 'STAFF'}
  csrfToken: string
}
export type Device = {
  shopId?:number;shopName?:string;shopPin?:string;brand?:string; gpu?:string; os?:string; screen?:string; hddGb?:number
  id: number; model: string; cpu: string; ramGb: number; ssdGb: number
  health: number; grade: string; pricePaise: number; available: boolean
}
type Page = {items: Device[]; total: number; page: number; size: number}

export type Requirements = {
  quantity:number; minRamGb:number; minHealth:number; budgetPaise:number; sameModel:boolean; q:string
}
export type Plan = {
  outcome:'RECOMMENDED'|'OVER_BUDGET'|'INSUFFICIENT_STOCK'
  items:Device[]; totalPaise:number; gapPaise:number; eligibleCount:number
}

export async function requestPlan(input:Requirements, token:string, signal:AbortSignal):Promise<Plan> {
  const response = await fetch('/api/v1/plans',{
    method:'POST', signal,
    headers:{'Content-Type':'application/json','X-CSRF-TOKEN':token},
    body: JSON.stringify(input)
  })
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

export class ApiError extends Error {
  constructor(public status: number, public code='',public ids:number[]=[],public requestId='') { super('Request failed') }
}

export async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch('/api/v1/' + path, {signal, cache:'no-store'})
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

export function useSession() {
  return useQuery({queryKey:['session'], queryFn:({signal})=>read<Session>('session',signal)})
}

export function useDevices(search: string) {
  return useQuery({queryKey:['devices',search], queryFn:({signal})=>read<Page>('devices?' + search,signal)})
}

export function useDevice(id: string) {
  return useQuery({queryKey:['passport',id], queryFn:({signal})=>read<Device>('devices/'+encodeURIComponent(id),signal)})
}

export async function write(path: 'accounts'|'session'|'session/google'|'profile/google', token: string, credentials?: {email:string; password:string}|{idToken:string;password?:string}) {
  const response = await fetch('/api/v1/'+path,{
    method: credentials ? 'POST' : 'DELETE',
    headers: {'X-CSRF-TOKEN': token, 'Content-Type':'application/json'},
    body: JSON.stringify(credentials)
  })
  if (!response.ok) throw new ApiError(response.status)
}

export function specs(d:Device) {
  const memory = d.ramGb ? d.ramGb+' GB RAM' : 'RAM unknown'
  const drives = [d.ssdGb && d.ssdGb+' GB SSD', d.hddGb && d.hddGb+' GB HDD'].filter(Boolean)
  return [memory, drives.join(' + ') || 'Storage unknown'].join(' · ')
}

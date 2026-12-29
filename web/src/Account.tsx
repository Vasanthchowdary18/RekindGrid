import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ApiError, useSession, write } from './api'
import { guestIds } from './store'

const credentials = z.object({
  email: z.string().trim().max(254).email('Enter a valid email address.'),
  password: z.string().min(12,'Use at least 12 characters.').max(64,'Use up to 64 characters.')
    .refine(p=>p.trim() && new TextEncoder().encode(p).length<=72,'Use a nonblank password of at most 72 bytes.'),
  confirmation: z.string().optional()
})
const registration = credentials.refine(v=>v.password===v.confirmation,
  {path:['confirmation'],message:'The passwords don’t match.'})

export function Account({create=false}:{create?:boolean}) {
  const [params] = useSearchParams()
  const target = params.get('next') || '/'
  const next = /^\/(?:devices(?:\/\d+)?|planner(?:\/result)?|seller|wishlist|shops|profile|cart|checkout|orders(?:\/[a-f0-9-]+(?:\/pay|\/receipt)?)?)?(?:\?.*)?$/.test(target) ? target : '/'
  const suffix = '?next='+encodeURIComponent(next)
  const session = useSession()
  const navigate = useNavigate()
  const [shown,show] = useState(false)
  const [message,setMessage] = useState('')
  const [googleBusy,setGoogleBusy] = useState(false)
  const [google,setGoogle] = useState<typeof import('./google')>()
  const enabled = !!session.data?.firebase
  useEffect(()=>{
    if (enabled) import('./google').then(setGoogle).catch(()=>setMessage('Google sign-in could not load. Refresh to retry.'))
  },[enabled])
  const {register, handleSubmit, formState:{errors,isSubmitting}} = useForm<z.infer<typeof credentials>>({
    resolver:zodResolver(create ? registration : credentials)
  })
  async function finish() {
    const fresh = await session.refetch()
    if (!fresh.data?.actor || fresh.isError) {
      setMessage('Could not confirm sign-in. Refresh to check your session.')
      return
    }
    navigate(fresh.data.actor.role==='STAFF'?'/staff/orders':guestIds().length?'/cart':next,{replace:true})
  }
  async function googleLogin() {
    if (!google || !session.data || googleBusy || isSubmitting) return
    setMessage('')
    setGoogleBusy(true)
    try {
      await google.signIn(session.data)
      await finish()
    } catch (e) {
      const code = e instanceof ApiError ? String(e.status) : (e as {code?:string})?.code || ''
      if (code==='403') await session.refetch()
      setMessage(({
        'auth/popup-closed-by-user':'Google sign-in was cancelled.',
        'auth/popup-blocked':'Allow pop-ups for this site and try again.',
        'auth/unauthorized-domain':'Ask the administrator to authorize this domain in Firebase.',
        '409':'This email already has an account. Sign in with your password, then open My profile to link Google.',
        '429':'Too many attempts. Wait one minute and try again.'
      } as Record<string,string>)[code] || 'Google sign-in failed. Try again or use email and password.')
    } finally { setGoogleBusy(false) }
  }
  const submit = handleSubmit(async ({email,password})=>{
    if (googleBusy) return
    setMessage('')
    if (!session.data) return
    try {
      await write(create?'accounts':'session',session.data.csrfToken,{email,password})
      if (create) navigate('/login'+suffix+'&created=1',{replace:true})
      else await finish()
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0
      if (status===403) await session.refetch()
      setMessage(({401:'Email or password was incorrect.',409:'Could not create this account. Try signing in.',
        403:'Session refreshed. Please try again.',429:'Too many attempts. Wait one minute and try again.',
        422:'Check the email and password requirements.'} as Record<number,string>)[status]
        || 'Service unavailable. Please try again.')
    }
  })
  const title = create?'Create account':'Sign in'
  return <form className="account" onSubmit={submit} noValidate>
    <small>REKINDGRID / BUYER</small>
    <h2>{title}</h2>
    {enabled && <>
      <p>Google shares your verified email with this demo. Your first sign-in creates a buyer account.</p>
      <button type="button" disabled={!google || googleBusy || isSubmitting || session.isError} onClick={googleLogin}>
        {googleBusy?'Waiting for Google…':'Continue with Google'}
      </button>
      <small>OR USE EMAIL AND PASSWORD</small>
    </>}
    <p>For password accounts, use a fictional email and a password you don’t use elsewhere.</p>
    {!create && params.has('created') && <p className="notice" role="status">Account created. Sign in to continue.</p>}
    <label>Email<input type="email" autoComplete="username" placeholder="student@example.test" {...register('email')}/></label>
    <span role="alert">{errors.email?.message}</span>
    <label>Password<input type={shown?'text':'password'} autoComplete={create?'new-password':'current-password'} {...register('password')}/></label>
    <span role="alert">{errors.password?.message}</span>
    <div className="bar"><small>12–64 characters · up to 72 bytes</small>
      <button type="button" onClick={()=>show(!shown)}>{shown?'Hide':'Show'} password</button></div>
    {create && <label>Confirm password<input type={shown?'text':'password'} autoComplete="new-password" {...register('confirmation')}/></label>}
    <span role="alert">{errors.confirmation?.message || message}</span>
    <button className="primary" disabled={googleBusy || isSubmitting || !session.data || session.isError}>{isSubmitting?'Working…':title}</button>
    <Link to={(create?'/login':'/register')+suffix}>{create?'Already registered? Sign in':'Create account'}</Link>
  </form>
}

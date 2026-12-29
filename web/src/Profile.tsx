import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from './api'
import { LocationPicker, campus, initialAddress } from './Location'
import { type BuyerProfile, usePrivate, useShop, message } from './store'

export function Profile() {
  const profile=usePrivate<BuyerProfile>('profile')
  if(profile.isPending) return <p role="status">Loading profile…</p>
  if(profile.isError) return <p role="alert">{message(profile.error)} <button onClick={()=>profile.refetch()}>Retry</button></p>
  return <Editor profile={profile.data}/>
}

function Editor({profile}:{profile:BuyerProfile}) {
  const {actor,session,client,send}=useShop()
  const [google,setGoogle]=useState<typeof import('./google')>()
  const [password,setPassword]=useState('')
  const [name,setName]=useState(profile.displayName)
  const [destination,setDestination]=useState(initialAddress)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  const enabled=!!session.data?.firebase
  useEffect(()=>{
    if(enabled && !profile.googleLinked)
      import('./google').then(setGoogle).catch(()=>setError('Google could not load. Refresh to retry.'))
  },[enabled,profile.googleLinked])

  async function save(addresses:string[],displayName=profile.displayName) {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const updated=await send<BuyerProfile>('profile','PUT',{displayName,addresses,version:profile.version})
      client.setQueryData(['private',actor?.id,'profile'],updated)
      setNotice('Changes saved.')
    } catch(e) {
      setError(e instanceof ApiError && e.status===409?'Profile changed in another tab. Refresh before editing.':message(e))
    } finally {setBusy(false)}
  }

  async function link() {
    if(!google || !session.data || !password) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await google.signIn(session.data,password)
      await client.invalidateQueries({queryKey:['private',actor?.id,'profile']})
      setNotice('Google linked. You can now sign in with Google or your password.')
    } catch(e) {
      const code=e instanceof ApiError?String(e.status):(e as {code?:string}).code||''
      setError(({
        '409':'Choose the Google account matching your buyer email. An existing link cannot be replaced.',
        '401':'Could not verify your password or Google sign-in. Check both and retry.',
        '429':'Too many attempts. Try again in one minute.',
        'auth/popup-closed-by-user':'Google linking cancelled.',
        'auth/popup-blocked':'Allow pop-ups for this site and try again.'
      } as Record<string,string>)[code]||'Linking failed. Refresh and try again.')
    } finally {setPassword('');setBusy(false)}
  }

  const codes=profile.addresses
  return <>
    <div className="bar"><h2>My profile</h2><Link to="/orders">My orders →</Link></div>
    <div role="status">{notice}</div>
    {error && <p role="alert">{error}</p>}
    <div className="split profile">
      <article className="stack">
        <h3>Saved destinations · {codes.length}/5</h3>
        <p>Use fictional addresses only. The first destination is selected at checkout.</p>
        {codes.map((code,i)=><div className="destination" key={code}>
          <b>{campus(code)}</b>
          <div className="actions">
            {i===0?<small>Default</small>:<button disabled={busy} onClick={()=>save([code,...codes.filter(c=>c!==code)])}>Make default</button>}
            <button disabled={busy} onClick={()=>save(codes.filter(c=>c!==code))}>Remove</button>
          </div>
        </div>)}
        {codes.length<5 && <>
          <LocationPicker remember={false} onChange={setDestination}/>
          <button className="primary" disabled={busy||!destination||codes.includes(destination)}
            onClick={()=>save([...codes,destination])}>{codes.includes(destination)?'Already saved':'Save destination'}</button>
        </>}
        <Link to="/cart">View cart</Link>
        <Link to="/seller">Seller dashboard</Link>
      </article>
      <div className="stack">
        <article className="stack">
          <h3>{profile.displayName || 'Buyer details'}</h3>
          <b>{actor?.email}</b>
          <label>Display name<input value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label>
          <button disabled={busy||name.trim()===profile.displayName} onClick={()=>save(codes,name.trim())}>Save name</button>
        </article>
        <article className="stack">
          <h3>Sign-in methods</h3>
          {profile.passwordEnabled && <b>Password enabled</b>}
          {profile.googleLinked?<b>Google connected</b>:enabled?<form className="stack" onSubmit={e=>{e.preventDefault();void link()}}>
            <p>Enter your RekindGrid password and choose the Google account matching {actor?.email}. Your orders and password stay in place.</p>
            <label>Current password<input type="password" autoComplete="current-password" required minLength={12} maxLength={64}
              value={password} onChange={e=>setPassword(e.target.value)}/></label>
            <button className="primary" disabled={busy||!google||!password}>Link Google account</button>
          </form>:<p>Google is unavailable on this server.</p>}
        </article>
      </div>
    </div>
  </>
}

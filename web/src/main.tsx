import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Routes, Route, Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CartPage, Checkout } from './Cart'
import { Orders, Detail, ReportPage } from './Orders'
import { setGuest } from './store'
import { Admin } from './Operations'
import { Profile } from './Profile'
import { Account } from './Account'
import { Shops, Seller } from './Shops'
import { Home, Catalogue, Passport, Wishlist } from './Catalogue'
import { Planner, PlanResult } from './Planner'
import { useSession, write } from './api'
import { ShopSearch } from './ShopSearch'
import './style.css'
import './commerce.css'
import styles from './Shell.module.css'

const client = new QueryClient({defaultOptions:{queries:{retry:false}}})

function Protected({role}:{role:'BUYER'|'STAFF'}) {
  const session=useSession()
  const location=useLocation()
  if(session.isPending) return <p role="status">Checking session…</p>
  if(session.isError) return <p>Reconnect to view this page.</p>
  if(!session.data.actor) return <article><h2>Sign in to continue</h2>
    <Link to={'/login?next='+encodeURIComponent(location.pathname+location.search)}>Sign in</Link></article>
  if(session.data.actor.role!==role) return <article><h2>Access denied</h2><Link to="/">Return home</Link></article>
  return <Outlet key={session.data.actor.id}/>
}

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const session = useSession()
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const page = new URLSearchParams(location.search).get('page')
  useEffect(()=>{ window.scrollTo(0,0) },[location.pathname,page])
  const actor = session.data?.actor
  async function logout() {
    if(!session.data) return
    setBusy(true)
    setError('')
    try {
      await write('session',session.data.csrfToken)
      setGuest([])
      sessionStorage.removeItem('lastPlan')
      client.removeQueries({queryKey:['private']})
      await session.refetch()
      navigate('/',{replace:true})
    } catch {
      await session.refetch()
      setError('Could not confirm sign-out. Refresh to check your session.')
    } finally { setBusy(false) }
  }
  return <main>
    <header>
      <Link className={styles.brand} to="/"><strong><i/>RekindGrid</strong></Link>
      {actor?.role!=='STAFF' && <ShopSearch/>}
      <nav className="actions">
        {actor?.role==='STAFF'?<>
          <Link to="/staff/admin">Admin</Link><Link to="/staff/orders">Queue</Link><Link to="/staff/report">Report</Link>
        </>:<>
          <Link to="/devices">Laptops</Link>
          <Link to="/planner">Lab planner</Link>
          <Link to="/shops">Shops</Link>
          <Link to="/wishlist">Wishlist</Link>
          <Link to="/cart">Cart</Link>
          {actor && <><Link to="/profile">My profile</Link><Link to="/orders">My orders</Link></>}
        </>}
        {actor ? <>
          <span className={styles.email}>{actor.email}</span>
          <button onClick={logout} disabled={busy}>Sign out</button>
        </> : <Link className="primary" to={'/login?next='+encodeURIComponent(location.pathname+location.search)}>Sign in</Link>}
      </nav>
    </header>
    <p className="marketNote">Demo store · Historical prices · Simulated stock, condition and delivery · No money moves</p>
    {session.isError && <p role="alert">Session unavailable. <button onClick={()=>session.refetch()}>Reconnect</button></p>}
    {error && <p role="alert">{error}</p>}
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/shops" element={<Shops/>}/>
      <Route path="/devices" element={<Catalogue/>}/>
      <Route path="/devices/:id" element={<Passport/>}/>
      <Route path="/planner" element={<Planner/>}/>
      <Route path="/planner/result" element={<PlanResult/>}/>
      <Route path="/register" element={<Account key="register" create/>}/>
      <Route path="/login" element={<Account key="login"/>}/>
      <Route path="/cart" element={<CartPage/>}/>
      <Route element={<Protected role="BUYER"/>}>
        <Route path="/seller" element={<Seller/>}/>
        <Route path="/wishlist" element={<Wishlist/>}/>
        <Route path="/profile" element={<Profile/>}/>
        <Route path="/checkout" element={<Checkout/>}/>
        <Route path="/orders" element={<Orders/>}/>
        <Route path="/orders/:id" element={<Detail/>}/>
        <Route path="/orders/:id/pay" element={<Detail view="pay"/>}/>
        <Route path="/orders/:id/receipt" element={<Detail view="receipt"/>}/>
      </Route>
      <Route element={<Protected role="STAFF"/>}>
        <Route path="/staff/admin" element={<Admin/>}/>
        <Route path="/staff/orders" element={<Orders staff/>}/>
        <Route path="/staff/orders/:id" element={<Detail staff/>}/>
        <Route path="/staff/report" element={<ReportPage/>}/>
      </Route>
      <Route path="*" element={<p>Page not found. <Link to="/">Return home</Link></p>}/>
    </Routes>
  </main>
}
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}><BrowserRouter><App/></BrowserRouter></QueryClientProvider>
)

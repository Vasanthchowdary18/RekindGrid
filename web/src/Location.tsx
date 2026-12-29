import { Link } from 'react-router-dom'
import { useState } from 'react'

export const areas:Record<string,string> = {
  '411001':'Camp, Pune, Maharashtra', '500081':'Madhapur, Hyderabad, Telangana',
  '560001':'Central Bengaluru, Karnataka', '600001':'George Town, Chennai, Tamil Nadu',
  '400001':'Fort, Mumbai, Maharashtra', '110001':'Connaught Place, New Delhi',
  '520010':'Benz Circle, Vijayawada, Andhra Pradesh', '523001':'Ongole, Andhra Pradesh',
  '530001':'Old Town, Visakhapatnam, Andhra Pradesh', '700001':'BBD Bagh, Kolkata, West Bengal'
}

export function campus(code:string) {
  if(code==='DEMO_PUNE') return 'Pune demo campus'
  if(code==='DEMO_HYD') return 'Hyderabad demo campus'
  const parts=code.split('_')
  const pin=parts[parts.length-1]
  const destination=parts[0]==='SHOP'?'Pickup · RekindGrid demo shop':'Delivery · Flat '+parts[1]+', Demo Residency'
  return destination+', '+areas[pin]+' '+pin
}

export function LocationPicker({onChange,remember=true}:{onChange?:(code:string)=>void;remember?:boolean}) {
  const [pin,setPin]=useState(()=>sessionStorage.getItem('areaPin')||'')
  const [mode,setMode]=useState('SHOP')
  const [unit,setUnit]=useState('')
  const code=(p:string,m:string,u:string)=>areas[p] ?
    m==='SHOP'?'SHOP_'+p:/^[1-9][0-9]{0,2}$/.test(u)?'HOME_'+u+'_'+p:'' : ''
  function choose(p:string,m=mode,u=unit) {
    setPin(p)
    setMode(m)
    setUnit(u)
    if(remember) sessionStorage.setItem('areaPin',p)
    onChange?.(code(p,m,u))
  }
  return <section className="areaPicker">
    <label>Delivery PIN code
      <input inputMode="numeric" maxLength={6} placeholder="Enter 6 digits" value={pin}
        onChange={e=>choose(e.target.value.replace(/[^0-9]/g,''))}/>
    </label>
    <label>Demo service area
      <select value={areas[pin]?pin:''} onChange={e=>choose(e.target.value)}>
        <option value="">Choose an area</option>
        {Object.entries(areas).map(([n,label])=><option key={n} value={n}>{label} · {n}</option>)}
      </select>
    </label>
    {pin.length===6 && <div role="status">
      {areas[pin]?<><strong>{areas[pin]}</strong><p>Demo delivery and shop pickup available</p></>:
        <p>Outside our demo coverage. Choose a listed area for checkout.</p>}
      <a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('laptop shops '+pin+' India')}
        target="_blank" rel="noopener noreferrer">Find local laptop shops ↗</a>
      <small>Independent shops on Google Maps</small>
      {areas[pin] && <Link to={'/shops?pin='+pin}>Browse local inventory →</Link>}
    </div>}
    {onChange && areas[pin] && <>
      <label>Receive your order<select value={mode} onChange={e=>choose(pin,e.target.value)}>
        <option value="SHOP">Shop pickup</option><option value="HOME">Demo home delivery</option>
      </select></label>
      {mode==='HOME' && <label>Demo Residency · fictional flat number
        <input value={unit} maxLength={3} placeholder="1–999" inputMode="numeric"
          onChange={e=>choose(pin,mode,e.target.value.replace(/[^0-9]/g,''))}/></label>}
      {code(pin,mode,unit) && <p>{campus(code(pin,mode,unit))}</p>}
    </>}
  </section>
}

export function initialAddress() {
  const pin=sessionStorage.getItem('areaPin')||''
  return areas[pin]?'SHOP_'+pin:''
}

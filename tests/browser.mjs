import {chromium} from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import {provision,sql,key,log,origin,sleep} from './support.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const staff=await provision(true)
const second=await provision()
const buyer={email:'student-'+key().slice(0,6)+'@example.test',password:key()}
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,env:{TEMP:process.env.TEMP,TMP:process.env.TMP,PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,LOCALAPPDATA:process.env.LOCALAPPDATA}})
const errors=[]
const scans={}
async function tab(record=false){
  const ctx=await browser.newContext({viewport:{width:1440,height:960},
    ...(record?{recordVideo:{dir:'results',size:{width:1080,height:720}}}:{})})
  const page=await ctx.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>d.accept())
  return page
}
const p=await tab(true)
const t=await tab()
const b=await tab()
const wait=(page,text)=>page.getByText(text,{exact:false}).first().waitFor()
const click=(page,text)=>page.getByText(text,{exact:true}).first().click()
async function snap(page,num) {
  await page.waitForTimeout(180)
  const widths=[]
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:960})
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    if(overflow>0) widths.push({width,overflow})
    if(width===390 || width===1440) await page.screenshot({path:'results/S'+num+'-'+width+'.png',fullPage:true})
  }
  const result=await new AxeBuilder({page}).withRules(['color-contrast','button-name','label','link-name','image-alt']).analyze()
  scans[num]={widths,issues:result.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])}
  writeFileSync('results/layout.json',JSON.stringify(scans,null,2))
  log('S'+num+' '+JSON.stringify(scans[num]))
}
async function login(page,creds){
  await page.goto(origin+'/login')
  await page.locator('input[name=email]').fill(creds.email)
  await page.locator('input[name=password]').fill(creds.password)
  await page.locator('form button.primary').click()
  await wait(page,'Sign out')
}

try {
  await p.goto(origin)
  await wait(p,'View details')
  await snap(p,'01')
  await p.locator('.hero a').first().click()
  await wait(p,'available · Page')
  await p.locator('input[type=search]').fill('#111')
  await wait(p,'Latitude 5420')
  await snap(p,'02')
  await p.locator('.card').first().click()
  await wait(p,'93%')
  await snap(p,'03')
  await p.goBack()
  await wait(p,'Latitude 5420')
  await click(p,'Lab planner')
  await snap(p,'04')
  await p.locator('input[name=budget]').fill('70000')
  await click(p,'Find kit →')
  await wait(p,'₹7,000 short')
  assert.equal(await p.getByText('Add kit to cart').count(),0)
  await snap(p,'06')
  await click(p,'← Edit requirements')
  await p.locator('input[name=budget]').fill('80000')
  await click(p,'Find kit →')
  await wait(p,'₹77,000')
  await snap(p,'05')
  await click(p,'Add kit to cart')
  await wait(p,'Sign in to continue')
  await snap(p,'07')
  await click(p,'Sign in to continue →')
  await wait(p,'Create account')
  await snap(p,'08')
  await click(p,'Create account')
  await wait(p,'Confirm password')
  await snap(p,'09')
  await p.locator('input[name=email]').fill(buyer.email)
  await p.locator('input[name=password]').fill(buyer.password)
  await p.locator('input[name=confirmation]').fill(buyer.password)
  await p.locator('form button.primary').click()
  await wait(p,'Account created')
  await p.locator('input[name=email]').fill(buyer.email)
  await p.locator('input[name=password]').fill(buyer.password)
  await p.locator('form button.primary').click()
  await wait(p,'Combine available devices')
  await click(p,'Combine available devices')
  await wait(p,'Continue to checkout')
  log('RG-15 guest kit explicitly merged after registration and sign-in')
  await click(p,'Continue to checkout →')
  await wait(p,'Reserve for 10 minutes')
  await snap(p,'10')
  await p.setViewportSize({width:320,height:800})
  await p.reload()
  await wait(p,'Reserve for 10 minutes')
  let locationReached=false
  for(let i=0;i<30;i++){
    await p.keyboard.press('Tab')
    const tag=await p.evaluate(()=>document.activeElement.tagName)
    if(tag==='SELECT' && !locationReached){await p.keyboard.press('ArrowDown');locationReached=true}
    if(await p.evaluate(()=>document.activeElement.textContent==='Reserve for 10 minutes'))break
  }
  assert.ok(locationReached)
  await p.keyboard.press('Enter')
  await wait(p,'Simulate approval')
  log('RG-32 reached campus and reserved by keyboard at 320px')
  await snap(p,'11')
  const payUrl=p.url()
  const orderUrl=payUrl.replace(/\/pay$/,'')
  await click(p,'Simulate decline')
  await wait(p,'Declined.')
  await snap(p,'13')
  await login(b,second)
  await b.goto(orderUrl)
  await wait(b,'couldn’t find this order')
  await snap(b,'20')
  await b.goto(origin+'/devices/111')
  await wait(b,'Unavailable')
  await b.goto(origin+'/orders')
  await b.reload()
  await wait(b,'No orders yet')
  log('RG-33 direct refresh and second-buyer isolation')
  await p.route('**/attempts',async route=>{
    await route.fetch()
    await route.abort('failed')
  },{times:1})
  await click(p,'Simulate approval')
  await wait(p,'Check status')
  assert.equal(await p.getByText('Simulate approval').count(),0)
  await click(p,'Check status')
  await wait(p,'Payment receipt')
  log('RG-25 lost approval recovered by checking server status')
  await click(p,'Payment receipt')
  await wait(p,'Paid · simulated')
  await snap(p,'12')
  await click(p,'Track order')
  await wait(p,'Order timeline')
  await snap(p,'16')
  await p.locator('header').getByText('My orders').click()
  await wait(p,'Open →')
  await snap(p,'15')
  await login(t,staff)
  await wait(t,'Fulfilment queue')
  await snap(t,'17')
  const id=orderUrl.split('/').at(-1)
  for(const target of ['packed','shipped','delivered']){
    await t.locator('a[href="/staff/orders/'+id+'"]').click()
    await wait(t,'Mark '+target)
    if(target==='packed') await snap(t,'18')
    await click(t,'Mark '+target)
    await wait(t,'Fulfilment queue')
  }
  await t.goto(origin+'/staff/report')
  await wait(t,'Current order counts')
  await snap(t,'19')
  await p.goto(orderUrl)
  await wait(p,'delivered')
  log('RG-36 complete simulated purchase through delivery with two buyers and staff')

  await b.goto(origin+'/devices/121')
  await click(b,'Add to cart')
  await click(b,'Continue to checkout →')
  await b.getByLabel('Delivery PIN code').fill('523001')
  await click(b,'Reserve for 10 minutes')
  await wait(b,'Cancel reservation')
  await click(b,'Cancel reservation')
  await wait(b,'This hold ended')
  await snap(b,'14')
  assert.deepEqual(errors,[])
  assert.equal(Object.keys(scans).length,20)
  log('S01-S20 captured, no uncaught page errors')
} catch(e) {
  console.log('Buyer',p.url(),(await p.locator('body').innerText()).slice(-500),'Errors',errors)
  throw e
} finally {
  for(const page of [p,b,t]) await page.context().close()
  await browser.close()
}

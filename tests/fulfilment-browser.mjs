import {chromium} from 'playwright'
import {Buyer,origin,provision,key} from './support.mjs'
import assert from 'node:assert/strict'

const creds=await provision()
const buyer=new Buyer()
await buyer.login(creds)
const unit=(await buyer.call('devices?size=1')).items[0]
const cart=await buyer.cart([unit.id])
const order=await buyer.reserve(cart.version,key(),201,'SHOP_523001')
const browser=await chromium.launch({executablePath:process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined,headless:true})
try {
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(8000)
  const button=name=>page.getByRole('button',{name,exact:true})
  await page.goto(origin+'/login?next=/orders/'+order.id+'/pay')
  await page.getByLabel('Email',{exact:true}).fill(creds.email)
  await page.getByLabel('Password',{exact:true}).fill(creds.password)
  await button('Sign in').click()
  await page.getByLabel('Payment method').selectOption('CARD')
  await button('Simulate decline').click()
  await page.getByText(/Debit or credit card · Declined/).waitFor()
  await page.getByLabel('Payment method').selectOption('UPI')
  await button('Simulate approval').click()
  await button('Print receipt').waitFor()
  await page.getByText(/UPI · Approved/).waitFor()
  await page.emulateMedia({media:'print'})
  assert.equal(await button('Print receipt').isVisible(),false)
  await page.emulateMedia({media:'screen'})
  await page.getByRole('link',{name:'Track order'}).click()
  await page.getByText('Ready for pickup',{exact:true}).waitFor()
  await page.getByText('Collected',{exact:true}).waitFor()
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('PASS: mobile payment retry, receipt, print styles and pickup tracking')
} finally {await browser.close()}

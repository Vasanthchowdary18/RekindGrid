import {chromium} from 'playwright'
import {Buyer,origin,provision,key} from './support.mjs'
import assert from 'node:assert/strict'

const customer=await provision(),operator=await provision(true)
const buyer=new Buyer(),staff=new Buyer()
await buyer.login(customer)
await staff.login(operator)
const unit=(await buyer.call('devices?size=1')).items[0]
const cart=await buyer.cart([unit.id])
const {id}=await buyer.reserve(cart.version,key(),201,'SHOP_523001')
const path='orders/'+id
await buyer.call(path+'/attempts',{outcome:'APPROVE'},200,'POST',key())
for(const nextStatus of ['PACKED','SHIPPED','DELIVERED']){
  const {version}=await buyer.call(path)
  await staff.call('staff/'+path,{expectedVersion:version,nextStatus},200,'PATCH')
}
const browser=await chromium.launch({executablePath:process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined,headless:true})
async function login(creds){
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(12000)
  page.on('dialog',dialog=>dialog.accept())
  await page.goto(origin+'/login')
  await page.getByLabel('Email',{exact:true}).fill(creds.email)
  await page.getByLabel('Password',{exact:true}).fill(creds.password)
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.getByRole('button',{name:'Sign out'}).waitFor()
  return page
}
try {
  const page=await login(customer)
  await page.goto(origin+'/'+path)
  await page.locator('summary').click()
  const text='Fictional review '+id.slice(0,8)
  await page.locator('textarea').fill(text)
  await page.getByText('Publish review').click()
  await page.getByText(/Review submitted/).waitFor()
  await page.getByLabel('Full order return').selectOption('DAMAGED')
  await page.getByRole('button',{name:/Request return/}).click()
  await page.getByText(/Return · REQUESTED/).waitFor()
  const admin=await login(operator)
  await admin.goto(origin+'/staff/admin')
  const request=admin.locator('article').filter({hasText:id.slice(0,8)})
  await request.getByText('Approve',{exact:true}).click()
  await request.getByText(/Confirm receipt/).click()
  await request.getByText(/Reference/).waitFor()
  const post=admin.locator('article').filter({hasText:text})
  await post.getByText('Hide review').click()
  await post.waitFor({state:'hidden'})
  await page.reload()
  await page.getByText(/Simulated refund reference/).waitFor()
  for(const tab of [page,admin])assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('PASS: buyer and staff mobile review, return and refund screens')
} finally {await browser.close()}

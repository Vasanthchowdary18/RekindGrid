import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {appendFileSync} from 'node:fs'
export const origin='http://127.0.0.1:8091'
export function sql(statement) {
  assert.equal(process.env.PGDATABASE,'rg_test')
  assert.equal(process.env.PGUSER,'rg_test')
  return execFileSync(process.platform==='win32'?'psql.exe':'psql',['-X','-qAt','-w','-h','127.0.0.1','-p','5432','-U','rg_test','-d','rg_test','-v','ON_ERROR_STOP=1'],{input:statement,encoding:'utf8'}).trim()
}
export const key=()=>crypto.randomUUID()
export const sleep=ms=>new Promise(r=>setTimeout(r,ms))
export function log(info) {
  console.log(info)
  appendFileSync('results/checks.log',new Date().toISOString()+' '+info+'\n')
}
export class Buyer {
  cookie=''
  csrf=''
  async call(path,body,expected=200,method=body?'POST':'GET',id,csrf=this.csrf) {
    const response=await fetch(origin+'/api/v1/'+path,{method,headers:{
      Cookie:this.cookie,'Content-Type':'application/json','X-CSRF-TOKEN':csrf,...(id?{'Idempotency-Key':id}:{})},
      body:body?JSON.stringify(body):undefined})
    const cookie=response.headers.get('set-cookie')
    if(cookie) this.cookie=cookie.split(';')[0]
    const text=await response.text()
    if(expected!==null) assert.equal(response.status,expected,method+' '+path+' '+response.status+' '+(response.ok?'':text.slice(0,180)))
    return text?JSON.parse(text):{}
  }
  async session(){
    const info=await this.call('session')
    this.csrf=info.csrfToken
    return info.actor
  }
  async login(creds){
    await this.session()
    const old=this.cookie
    await this.call('session',creds,204)
    assert.notEqual(this.cookie,old)
    const actor=await this.session()
    assert.ok(actor?.id)
    return actor
  }
  async cart(ids,expected=200) {
    const current=await this.call('cart')
    return this.call('cart',{deviceIds:ids,expectedVersion:current.version},expected,'PUT')
  }
  reserve(cartVersion,id=key(),expected=201,addressCode='DEMO_PUNE'){
    return this.call('orders',{cartVersion,addressCode},expected,'POST',id)
  }
}
export async function provision(staff=false) {
  const client=new Buyer()
  const creds={email:'demo-'+key()+'@example.test',password:key()}
  await client.session()
  await client.call('accounts',creds,201)
  assert.equal(sql("SELECT role FROM account WHERE email='"+creds.email+"' AND password_hash LIKE '{bcrypt}%'"),'BUYER')
  if(staff) sql("UPDATE account SET role='STAFF' WHERE email='"+creds.email+"'")
  return creds
}

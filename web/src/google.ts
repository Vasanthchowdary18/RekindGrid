import { initializeApp } from 'firebase/app'
import { GoogleAuthProvider, initializeAuth, browserPopupRedirectResolver, inMemoryPersistence, signInWithPopup, signOut } from 'firebase/auth'
import { write, type Session } from './api'

function setup(config: NonNullable<Session['firebase']>) {
  return initializeAuth(initializeApp(config), {
    persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver
  })
}
let auth: ReturnType<typeof setup> | undefined

export async function signIn(session: Session, password?:string) {
  if (!session.firebase) throw new Error('Missing configuration')
  const client = auth ??= setup(session.firebase)
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({prompt:'select_account'})
  try {
    const result = await signInWithPopup(client, provider)
    await write(password===undefined?'session/google':'profile/google',session.csrfToken,{password,idToken:await result.user.getIdToken()})
  } finally {
    await signOut(client).catch(()=>{})
  }
}

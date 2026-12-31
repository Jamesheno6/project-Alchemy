import { createClient } from '@supabase/supabase-js'
import { endpoint, leave, persist, profile, publishable, termsVersion, type Profile } from './profile.ts'
import { blank, parseBackup, type Backup } from './store.ts'

// Keep guest work separate. Auth tokens and the signed-in copy live only in this tab.
const storageKey = 'alchemy.auth.v1'
const client = createClient(endpoint, publishable, {
  auth: { storage: sessionStorage, storageKey, flowType: 'pkce', detectSessionInUrl: false }
})
export async function register(email: string, password: string) {
  const { error } = await client.auth.signUp({ email, password, options: {
    data: { adult_confirmed: true, terms_version: termsVersion },
    emailRedirectTo: location.origin + location.pathname
  } })
  if (error) throw Error('Registration failed. Check your team invitation and password, or try again later.')
}

export async function signIn(email: string, password: string) {
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw Error('Check your email and password and confirm your email before signing in.')
  try {
    await openProfile(data.user.id)
  } catch (e) {
    await client.auth.signOut({ scope: 'local' }).catch(() => {})
    sessionStorage.removeItem(storageKey)
    throw e
  }
}
async function openProfile(id: string) {
  const { data: row, error: readError } = await client.from('study_accounts')
    .select('revision,snapshot,terms_version').eq('user_id', id).single()
  if (readError || row.terms_version !== termsVersion) throw Error('Could not open this profile. Your guest work is unchanged.')
  const backup: Backup = row.snapshot ? parseBackup(JSON.stringify(row.snapshot)) : {
    app: 'project-alchemy', version: 1, exported: new Date().toISOString(), state: blank(), drafts: {}
  }
  persist({ id, revision: row.revision, dirty: false, backup })
  history.replaceState(null, '', location.pathname)
  location.reload()
}

let report = (_status: string) => {}
let saving: Promise<void> | undefined
let version = 0
let timer: number
export function sync(p: Profile) {
  if (saving) return saving
  clearTimeout(timer)
  saving = upload(p).then(() => report('Saved'), e => { report(e.message); throw e })
    .finally(() => { saving = undefined })
  return saving
}
async function upload(p: Profile) {
  while (p.dirty) {
    const batch = version
    const { data, error } = await client.from('study_accounts')
      .update({ snapshot: p.backup }).eq('user_id', p.id).eq('revision', p.revision)
      .select('revision').maybeSingle()
    if (error) throw Error('Sync paused. Reconnect and retry. Export your work before closing this tab.')
    if (!data) throw Error('A different session saved progress. Export this tab, sign in again and import the file to combine changes.')
    p.revision = data.revision
    p.dirty = batch !== version
    persist(p)
  }
}
export function watch(p: Profile, status: (s: string) => void) {
  report = status
  const schedule = () => {
    if (!p.dirty) return
    version++
    clearTimeout(timer)
    status('Saving…')
    timer = window.setTimeout(() => {
      void sync(p).catch(() => {})
    }, 600)
  }
  addEventListener('study-change', schedule)
  addEventListener('online', schedule)
  addEventListener('beforeunload', e => { if (p.dirty) { e.preventDefault(); e.returnValue = true } })
  schedule()
}
// Pull only on request so another device cannot replace the active editor.
export async function refresh(p: Profile) {
  await sync(p)
  const before = version
  const { data, error } = await client.from('study_accounts')
    .select('revision,snapshot,terms_version').eq('user_id', p.id).single()
  if (error || data.terms_version !== termsVersion) throw Error('Could not refresh your progress. Try again online.')
  if (data.revision <= p.revision || p.dirty || version !== before) return
  const backup = parseBackup(JSON.stringify(data.snapshot))
  persist({ ...p, revision: data.revision, backup })
  location.reload()
}

export async function signOut(remove: boolean) {
  if (!profile) return
  clearTimeout(timer)
  if (saving) await saving.catch(() => {})
  if (remove) {
    const { data } = await client.auth.getUser()
    if (data.user?.id !== profile.id) throw Error('Sign in again before deleting this account.')
    const { error } = await client.rpc('delete_study_account')
    if (error) throw Error('Could not delete the account. Try again online.')
  }
  leave()
  await client.auth.signOut({ scope: 'local' }).catch(() => {})
  sessionStorage.removeItem(storageKey)
  profile.dirty = false
  history.replaceState(null, '', location.pathname)
  location.reload()
}

import { useState } from 'preact/hooks'
import { profile } from '../engine/profile.ts'
import { register, signIn, signOut, refresh } from '../engine/cloud.ts'
import { Link } from './bits.tsx'

export default function Account() {
  const [create, setCreate] = useState(false), [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(''), [deleting, setDeleting] = useState(false)
  async function run(action: () => Promise<void>, success = '') {
    if (busy) return
    setMessage(''); setBusy(true)
    try { await action(); setMessage(success) }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Try again when online.') }
    finally { setBusy(false) }
  }
  const status = <p role="status">{busy ? 'Working…' : message}</p>
  if (profile) return <section class="account">
    <h1>Account</h1>
    <p>Progress and drafts save automatically. Sign in on another device to open the last saved copy. When switching devices, wait for Saved, then sign in or choose Sync now on the other device.</p>
    <p>Guest work stays separate. Use <Link to="settings">Settings</Link> to export or import a backup.</p>
    <div class="row"><button disabled={busy} class="primary" onClick={() => run(() => refresh(profile!), 'Changes saved.')}>Sync now</button>
      <button disabled={busy} onClick={() => {
        if (!profile!.dirty || confirm('Unsynced edits will be lost. Sign out anyway?')) void run(() => signOut(false))
      }}>Sign out</button></div>
    {status}
    {deleting ? <><p>This permanently removes your sign-in and cloud progress. Guest work and downloaded files remain.</p>
      <div class="row"><button class="danger" disabled={busy} onClick={() => run(() => signOut(true))}>Permanently delete account</button>
      <button onClick={() => setDeleting(false)}>Cancel</button></div></> :
      <button class="quiet" onClick={() => setDeleting(true)}>Delete account…</button>}
  </section>
  return <section class="account">
    <h1>{create ? 'Create account' : 'Sign in'}</h1>
    <p>Accounts are currently for invited team members. Everyone can <Link to="">study as a guest</Link>.</p>
    <p class="fine">Guest work stays on this device. Export it in <Link to="settings">Settings</Link> to bring it into your account.</p>
    <form key={String(create)} onSubmit={e => {
      e.preventDefault()
      const form = e.currentTarget, values = new FormData(form)
      const email = String(values.get('email')).trim(), password = String(values.get('password'))
      if (create) void run(async () => {
        await register(email, password)
        form.reset(); setCreate(false)
      }, 'Check your email. Follow the confirmation link, then return to this tab to sign in.')
      else void run(() => signIn(email, password))
    }}>
      <label>Email<input type="email" name="email" autoComplete="email" required /></label>
      <label>Password<input type="password" name="password" autoComplete={create ? 'new-password' : 'current-password'} minLength={create ? 12 : undefined} required /></label>
      {create && <>
        <p class="fine">Use at least 12 characters. We’ll email a confirmation link.</p>
        <label class="check"><input type="checkbox" required name="adult" />I confirm I am 18 or older.</label>
        <label class="check"><input type="checkbox" required name="terms" /><span>I agree to the <a href="#/terms" target="_blank" rel="noopener">Terms and Conditions</a> and have read the <a href="#/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span></label>
      </>}
      <button type="submit" class="primary" disabled={busy}>{create ? 'Create account' : 'Sign in'}</button>
    </form>
    {status}
    <button class="quiet" disabled={busy} onClick={() => { setMessage(''); setCreate(!create) }}>{create ? 'Already registered? Sign in' : 'Create a team account'}</button>
  </section>
}

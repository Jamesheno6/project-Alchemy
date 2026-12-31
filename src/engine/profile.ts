import type { Backup } from './store.ts'

export const endpoint = 'https://mmvqrkxknxybgpracntt.supabase.co'
export const publishable = 'sb_publishable_f4DXkzW1ooa0j-0idHFTCw_j-rYfJcH'
export const termsVersion = '2026-12-31'
const key = 'alchemy.profile.v1'
export interface Profile { id: string; revision: number; dirty: boolean; backup: Backup }
function restore(): Profile | null {
  try {
    if (typeof sessionStorage === 'undefined') return null
    const data = sessionStorage.getItem(key)
    return data ? JSON.parse(data) : null
  } catch { return null }
}
// Guest IndexedDB is never copied into an account implicitly.
export const profile = restore()
export function persist(p: Profile) { sessionStorage.setItem(key, JSON.stringify(p)) }
export function leave() { sessionStorage.removeItem(key) }
export function changeBackup(edit: (b: Backup) => void) {
  if (!profile) throw Error('No active account')
  edit(profile.backup)
  profile.dirty = true
  persist(profile)
  window.dispatchEvent(new Event('study-change'))
}

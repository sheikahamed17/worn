import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { useAppStore } from '@/store/useAppStore'
import type { AppUser } from '@/types'

export type AuthStatus = 'loading' | 'ready' | 'denied' | 'setup' | 'error'

/**
 * Cloudflare Access signs the user in before the app even loads, so there is no
 * login form: this only asks the Worker who that user is. 'denied' means signed in
 * with an account not on ALLOWED_EMAILS; 'setup' means this deploy has no Access or
 * allowlist configured yet (a fresh one-click deploy); 'error' means the Worker could
 * not confirm anyone - offline, or Access is misconfigured.
 */
export function useAuth(): AuthStatus {
  const setUser = useAppStore((s) => s.setUser)
  const [status, setStatus] = useState<AuthStatus>('loading')

  useEffect(() => {
    apiFetch('/api/me')
      .then(async (res) => {
        if (res.status === 403) return setStatus('denied')
        if (res.status === 503) {
          const body = await res.json().catch(() => null)
          if (body?.error?.code === 'setup') return setStatus('setup')
        }
        if (!res.ok) return setStatus('error')
        setUser((await res.json()) as AppUser)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [setUser])

  return status
}

/** Ends the Access session; Access shows its sign-in page on the next visit. */
export async function signOut(): Promise<void> {
  window.location.assign('/cdn-cgi/access/logout')
}

import { createClient } from '@supabase/supabase-js'

// Only the publishable key belongs here. The service_role key never goes in
// the browser app.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !key) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local.')
}

// Public visitors never sign in, so nothing is stored on their phone.
// Staff sessions are kept in sessionStorage and end when the tab closes.
export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    storage: typeof window === 'undefined' ? undefined : window.sessionStorage,
  },
})

'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AuthUser = {
  id?: number
  username: string
  display_name?: string
  email?: string
  role?: number
  status?: number
  quota?: number
  used_quota?: number
  group?: string
}

type AuthState = {
  user: AuthUser | null
  accessToken: string | null
  hydrated: boolean
  setSession: (user: AuthUser, accessToken: string) => void
  setUser: (user: AuthUser | null) => void
  clear: () => void
  markHydrated: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      hydrated: false,
      setSession: (user, accessToken) => set({ user, accessToken }),
      setUser: (user) => set({ user }),
      clear: () => set({ user: null, accessToken: null }),
      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'new-api-atelier-auth',
      partialize: (state) => ({ user: state.user, accessToken: state.accessToken }),
      onRehydrateStorage: () => (state) => {
        state?.markHydrated()
      },
    }
  )
)

export function isAdmin(user: AuthUser | null): boolean {
  return (user?.role ?? 0) >= 10
}

export function isSuperAdmin(user: AuthUser | null): boolean {
  return (user?.role ?? 0) >= 100
}

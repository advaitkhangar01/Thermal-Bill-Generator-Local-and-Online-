import { create } from 'zustand'

export const useAuthStore = create((set, get) => ({
  isAuthenticated: false,
  noPinRequired: false,
  sessionDate: null,

  login: () => {
    set({ isAuthenticated: true, sessionDate: new Date().toDateString() })
  },

  logout: () => {
    set({ isAuthenticated: false })
  },

  // Check if session is still valid (same day)
  checkSession: () => {
    const { sessionDate } = get()
    if (sessionDate && sessionDate === new Date().toDateString()) {
      set({ isAuthenticated: true })
      return true
    }
    return false
  },

  setNoPinRequired: (val) => set({ noPinRequired: val }),
}))

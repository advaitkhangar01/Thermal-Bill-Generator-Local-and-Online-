import { create } from 'zustand'
import { dbService } from '@/services/dbAdapter'

export const useSettingsStore = create((set, get) => ({
  settings: null,
  loading: false,

  loadSettings: async () => {
    set({ loading: true })
    try {
      const settings = await dbService.settings.get()
      set({ settings, loading: false })
      return settings
    } catch (err) {
      set({ loading: false })
      console.error('Failed to load settings:', err)
    }
  },

  updateSettings: async (data) => {
    await dbService.settings.update(data)
    await get().loadSettings()
  },

  getSetting: (key, fallback = null) => {
    return get().settings?.[key] ?? fallback
  },
}))

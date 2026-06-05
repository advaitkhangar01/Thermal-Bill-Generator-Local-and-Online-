import { mobileDb, initMobileDatabase } from './mobileDb'

const isElectron = !!(window.api && window.api.settings)

// Export initialization function
export async function initializeDatabase() {
  if (isElectron) {
    console.log('[DB Adapter] Desktop mode detected. Using Electron IPC database.')
    // Electron database is initialized in main process, so no action needed on client
    return true
  } else {
    console.log('[DB Adapter] Mobile/Browser mode detected. Initializing client-side sql.js SQLite engine.')
    try {
      await initMobileDatabase()
      window.api = dbService // Polyfill for mobile compatibility
      console.log('[DB Adapter] Client Wasm SQLite database initialized successfully!')
      return true
    } catch (err) {
      console.error('[DB Adapter] Failed to initialize mobile database:', err)
      throw err
    }
  }
}

// Proxied database API wrapper matching desktop window.api signature
export const dbService = {
  isElectron,
  
  settings: {
    get: async () => {
      if (isElectron) return window.api.settings.get()
      return mobileDb.settings.get()
    },
    update: async (data) => {
      if (isElectron) return window.api.settings.update(data)
      return mobileDb.settings.update(data)
    },
    isSetupComplete: async () => {
      if (isElectron) return window.api.settings.isSetupComplete()
      return mobileDb.settings.isSetupComplete()
    }
  },

  invoice: {
    getNextNumber: async () => {
      if (isElectron) return window.api.invoice.getNextNumber()
      return mobileDb.invoice.getNextNumber()
    },
    create: async (data) => {
      if (isElectron) return window.api.invoice.create(data)
      return mobileDb.invoice.create(data)
    },
    update: async (data) => {
      if (isElectron) return window.api.invoice.update(data)
      return mobileDb.invoice.update(data)
    },
    list: async (filters) => {
      if (isElectron) return window.api.invoice.list(filters)
      return mobileDb.invoice.list(filters)
    },
    get: async (id) => {
      if (isElectron) return window.api.invoice.get(id)
      return mobileDb.invoice.get(id)
    },
    delete: async (id) => {
      if (isElectron) return window.api.invoice.delete(id)
      return mobileDb.invoice.delete(id)
    },
    getLast: async () => {
      if (isElectron) return window.api.invoice.getLast()
      return mobileDb.invoice.getLast()
    },
    duplicate: async (id) => {
      if (isElectron) return window.api.invoice.duplicate(id)
      return mobileDb.invoice.duplicate(id)
    },
    addPayment: async (data) => {
      if (isElectron) return window.api.invoice.addPayment(data)
      return mobileDb.invoice.addPayment(data)
    },
    getPayments: async (invoiceId) => {
      if (isElectron) return window.api.invoice.getPayments(invoiceId)
      return mobileDb.invoice.getPayments(invoiceId)
    }
  },

  customer: {
    search: async (query) => {
      if (isElectron) return window.api.customer.search(query)
      return mobileDb.customer.search(query)
    },
    list: async (filters) => {
      if (isElectron) return window.api.customer.list(filters)
      return mobileDb.customer.list(filters)
    },
    create: async (data) => {
      if (isElectron) return window.api.customer.create(data)
      return mobileDb.customer.create(data)
    },
    update: async (data) => {
      if (isElectron) return window.api.customer.update(data)
      return mobileDb.customer.update(data)
    },
    get: async (id) => {
      if (isElectron) return window.api.customer.get(id)
      return mobileDb.customer.get(id)
    },
    getOutstanding: async () => {
      if (isElectron) return window.api.customer.getOutstanding()
      return mobileDb.customer.getOutstanding()
    }
  },

  expense: {
    create: async (data) => {
      if (isElectron) return window.api.expense.create(data)
      return mobileDb.expense.create(data)
    },
    list: async (filters) => {
      if (isElectron) return window.api.expense.list(filters)
      return mobileDb.expense.list(filters)
    },
    update: async (data) => {
      if (isElectron) return window.api.expense.update(data)
      return mobileDb.expense.update(data)
    },
    delete: async (id) => {
      if (isElectron) return window.api.expense.delete(id)
      return mobileDb.expense.delete(id)
    }
  },

  report: {
    daily: async (date) => {
      if (isElectron) return window.api.report.daily(date)
      return mobileDb.report.daily(date)
    },
    monthly: async (year, month) => {
      if (isElectron) return window.api.report.monthly(year, month)
      return mobileDb.report.monthly(year, month)
    },
    paymentSummary: async () => {
      if (isElectron) return window.api.report.paymentSummary()
      return mobileDb.report.paymentSummary()
    }
  },

  backup: {
    export: async () => {
      if (isElectron) return window.api.backup.export()
      return mobileDb.backup.export()
    },
    import: async () => {
      if (isElectron) return window.api.backup.import()
      return mobileDb.backup.import()
    }
  }
}

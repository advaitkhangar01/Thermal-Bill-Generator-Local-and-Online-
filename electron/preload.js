const { contextBridge, ipcRenderer } = require('electron')

// Expose safe API bridge to renderer process
contextBridge.exposeInMainWorld('api', {
  // Settings
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (data) => ipcRenderer.invoke('settings:update', data),
    isSetupComplete: () => ipcRenderer.invoke('settings:isSetupComplete'),
  },

  // Invoices
  invoice: {
    create: (data) => ipcRenderer.invoke('invoice:create', data),
    update: (data) => ipcRenderer.invoke('invoice:update', data),
    list: (filters) => ipcRenderer.invoke('invoice:list', filters),
    get: (id) => ipcRenderer.invoke('invoice:get', id),
    delete: (id) => ipcRenderer.invoke('invoice:delete', id),
    getNextNumber: () => ipcRenderer.invoke('invoice:getNextNumber'),
    getLast: () => ipcRenderer.invoke('invoice:getLast'),
    duplicate: (id) => ipcRenderer.invoke('invoice:duplicate', id),
    addPayment: (data) => ipcRenderer.invoke('invoice:addPayment', data),
    getPayments: (invoiceId) => ipcRenderer.invoke('invoice:getPayments', invoiceId),
  },

  // Customers
  customer: {
    search: (query) => ipcRenderer.invoke('customer:search', query),
    create: (data) => ipcRenderer.invoke('customer:create', data),
    update: (data) => ipcRenderer.invoke('customer:update', data),
    get: (id) => ipcRenderer.invoke('customer:get', id),
    list: (filters) => ipcRenderer.invoke('customer:list', filters),
    getOutstanding: () => ipcRenderer.invoke('customer:getOutstanding'),
  },

  // Expenses
  expense: {
    create: (data) => ipcRenderer.invoke('expense:create', data),
    list: (filters) => ipcRenderer.invoke('expense:list', filters),
    delete: (id) => ipcRenderer.invoke('expense:delete', id),
    update: (data) => ipcRenderer.invoke('expense:update', data),
  },

  // Reports
  report: {
    daily: (date) => ipcRenderer.invoke('report:daily', date),
    monthly: (year, month) => ipcRenderer.invoke('report:monthly', year, month),
    paymentSummary: (filters) => ipcRenderer.invoke('report:paymentSummary', filters),
  },

  // Backup
  backup: {
    export: () => ipcRenderer.invoke('backup:export'),
    import: () => ipcRenderer.invoke('backup:import'),
  },
})

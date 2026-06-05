const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const fs = require('fs')

// Import IPC handlers
const { registerSettingsHandlers } = require('./ipc/settingsHandlers')
const { registerInvoiceHandlers } = require('./ipc/invoiceHandlers')
const { registerCustomerHandlers } = require('./ipc/customerHandlers')
const { registerExpenseHandlers } = require('./ipc/expenseHandlers')
const { registerReportHandlers } = require('./ipc/reportHandlers')
const { registerBackupHandlers } = require('./ipc/backupHandlers')
const { initDatabase, wasDbRecovered } = require('./db/database')

const isDev = process.env.NODE_ENV === 'development'

let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#0F0F1A',
    titleBarStyle: 'default',
    icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  // Load app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(async () => {
  // Initialize SQLite database (sql.js is async)
  try {
    await initDatabase()
    console.log('[BillBook] Database initialized successfully')

    if (wasDbRecovered()) {
      setTimeout(() => {
        dialog.showMessageBox({
          type: 'warning',
          title: 'Database Restored from Backup',
          message: 'The main database file was found to be corrupted and could not be loaded. BillBook has automatically restored your data from the most recent daily backup.\n\nPlease check your recent bills to ensure no recent entries are missing.',
          buttons: ['OK']
        })
      }, 1500)
    }
  } catch (err) {
    console.error('[BillBook] Database init failed:', err)
    dialog.showErrorBox('Database Error', `Failed to initialize database: ${err.message}`)
    app.quit()
    return
  }

  // Register all IPC handlers
  registerSettingsHandlers(ipcMain)
  registerInvoiceHandlers(ipcMain)
  registerCustomerHandlers(ipcMain)
  registerExpenseHandlers(ipcMain)
  registerReportHandlers(ipcMain)
  registerBackupHandlers(ipcMain, dialog, app)

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

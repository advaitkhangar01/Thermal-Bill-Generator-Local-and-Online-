const { getDb, getDbPath } = require('../db/database')
const path = require('path')
const fs = require('fs')
const dayjs = require('dayjs')

function registerBackupHandlers(ipcMain, dialog, app) {
  ipcMain.handle('backup:export', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Save BillBook Backup',
      defaultPath: `billbook-backup-${dayjs().format('YYYY-MM-DD')}.db`,
      filters: [{ name: 'BillBook Backup', extensions: ['db'] }],
    })
    if (canceled || !filePath) return { success: false, canceled: true }

    try {
      const db = getDb()
      const data = db.export()
      fs.writeFileSync(filePath, Buffer.from(data))
      return { success: true, filePath }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('backup:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Restore BillBook Backup',
      filters: [{ name: 'BillBook Backup', extensions: ['db'] }],
      properties: ['openFile'],
    })
    if (canceled || !filePaths?.length) return { success: false, canceled: true }

    const { response } = await dialog.showMessageBox({
      type: 'warning',
      buttons: ['Restore', 'Cancel'],
      defaultId: 1,
      title: 'Restore Backup',
      message: 'This will replace all current data. Are you sure?',
    })
    if (response !== 0) return { success: false, canceled: true }

    try {
      const dbPath = getDbPath()
      fs.copyFileSync(filePaths[0], dbPath)
      app.relaunch()
      app.exit(0)
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })
}

module.exports = { registerBackupHandlers }

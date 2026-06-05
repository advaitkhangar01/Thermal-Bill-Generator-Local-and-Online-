const { dbRun, dbGet, dbAll, saveDatabase } = require('../db/database')
const dayjs = require('dayjs')

function generateInvoiceNumber(shopName, financialYear, counter) {
  const abbr = (shopName || 'BILL')
    .split(/\s+/)
    .map(w => w[0]?.toUpperCase() || '')
    .join('')
    .substring(0, 4) || 'BILL'
  return `${abbr}/${financialYear}/${String(counter).padStart(4, '0')}`
}

function getCurrentFinancialYear() {
  const now = dayjs()
  const month = now.month() + 1
  const year = now.year()
  if (month >= 4) return `${String(year).slice(2)}-${String(year + 1).slice(2)}`
  return `${String(year - 1).slice(2)}-${String(year).slice(2)}`
}

function registerSettingsHandlers(ipcMain) {
  ipcMain.handle('settings:get', () => {
    return dbGet('SELECT * FROM settings WHERE id = 1')
  })

  ipcMain.handle('settings:update', (event, data) => {
    const allowed = [
      'shop_name', 'shop_address', 'shop_mobile', 'shop_gstin', 'shop_logo',
      'invoice_prefix', 'gst_enabled', 'default_gst_rate', 'printer_type',
      'printer_name', 'paper_size', 'copies', 'footer_message', 'invoice_theme',
      'pin_hash', 'setup_complete', 'hindi_mode', 'financial_year'
    ]
    const fields = Object.keys(data).filter(k => allowed.includes(k))
    if (fields.length === 0) return { success: false }

    const setClauses = fields.map(f => `${f} = ?`).join(', ')
    const values = [...fields.map(f => data[f]), dayjs().format('YYYY-MM-DD HH:mm:ss')]
    dbRun(`UPDATE settings SET ${setClauses}, updated_at = ? WHERE id = 1`, values)
    return { success: true }
  })

  ipcMain.handle('settings:isSetupComplete', () => {
    const row = dbGet('SELECT setup_complete FROM settings WHERE id = 1')
    return { complete: row?.setup_complete === 1 }
  })

  ipcMain.handle('settings:getNextInvoiceNumber', () => {
    const settings = dbGet('SELECT * FROM settings WHERE id = 1')
    const currentFY = getCurrentFinancialYear()
    if (settings.financial_year !== currentFY) {
      dbRun('UPDATE settings SET financial_year = ?, invoice_counter = 1 WHERE id = 1', [currentFY])
      settings.invoice_counter = 1
      settings.financial_year = currentFY
    }
    return {
      number: generateInvoiceNumber(settings.shop_name, settings.financial_year, settings.invoice_counter),
      counter: settings.invoice_counter,
      financialYear: settings.financial_year,
    }
  })
}

module.exports = { registerSettingsHandlers }

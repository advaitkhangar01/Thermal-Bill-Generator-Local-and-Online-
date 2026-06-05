const { dbRun, dbGet, dbAll } = require('../db/database')
const dayjs = require('dayjs')
const now = () => dayjs().format('YYYY-MM-DD HH:mm:ss')

function registerCustomerHandlers(ipcMain) {
  ipcMain.handle('customer:search', (event, query) => {
    const s = `%${query || ''}%`
    return dbAll('SELECT * FROM customers WHERE name LIKE ? OR mobile LIKE ? ORDER BY name ASC LIMIT 20', [s, s])
  })

  ipcMain.handle('customer:list', (event, filters = {}) => {
    let query = 'SELECT * FROM customers WHERE 1=1'
    const params = []
    if (filters.search) {
      query += ' AND (name LIKE ? OR mobile LIKE ?)'
      const s = `%${filters.search}%`; params.push(s, s)
    }
    query += ' ORDER BY name ASC'
    if (filters.limit) { query += ' LIMIT ?'; params.push(filters.limit) }
    return dbAll(query, params)
  })

  ipcMain.handle('customer:create', (event, data) => {
    const ts = now()
    dbRun('INSERT INTO customers (name,mobile,address,gstin,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?)',
      [data.name||'', data.mobile||'', data.address||'', data.gstin||'', data.notes||'', ts, ts])
    const row = dbGet('SELECT id FROM customers WHERE name = ? ORDER BY id DESC LIMIT 1', [data.name])
    return { success: true, id: row?.id }
  })

  ipcMain.handle('customer:update', (event, data) => {
    dbRun('UPDATE customers SET name=?,mobile=?,address=?,gstin=?,notes=?,updated_at=? WHERE id=?',
      [data.name, data.mobile||'', data.address||'', data.gstin||'', data.notes||'', now(), data.id])
    return { success: true }
  })

  ipcMain.handle('customer:get', (event, id) => {
    const customer = dbGet('SELECT * FROM customers WHERE id = ?', [id])
    if (!customer) return null
    customer.invoices = dbAll(
      `SELECT id,invoice_number,grand_total,payment_status,amount_due,created_at
       FROM invoices WHERE customer_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 20`, [id])
    return customer
  })

  ipcMain.handle('customer:getOutstanding', () => {
    return dbAll('SELECT * FROM customers WHERE outstanding_balance > 0 ORDER BY outstanding_balance DESC')
  })
}

module.exports = { registerCustomerHandlers }

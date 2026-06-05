const { dbRun, dbGet, dbAll } = require('../db/database')
const dayjs = require('dayjs')
const now = () => dayjs().format('YYYY-MM-DD HH:mm:ss')

function registerExpenseHandlers(ipcMain) {
  ipcMain.handle('expense:create', (event, data) => {
    const ts = now()
    dbRun('INSERT INTO expenses (title,amount,category,notes,expense_date,created_at) VALUES (?,?,?,?,?,?)',
      [data.title||'', data.amount||0, data.category||'general', data.notes||'',
       data.expense_date || dayjs().format('YYYY-MM-DD'), ts])
    return { success: true }
  })

  ipcMain.handle('expense:list', (event, filters = {}) => {
    let query = 'SELECT * FROM expenses WHERE 1=1'
    const params = []
    if (filters.dateFrom) { query += ' AND expense_date >= ?'; params.push(filters.dateFrom) }
    if (filters.dateTo)   { query += ' AND expense_date <= ?'; params.push(filters.dateTo) }
    if (filters.category) { query += ' AND category = ?'; params.push(filters.category) }
    query += ' ORDER BY expense_date DESC, created_at DESC'
    return dbAll(query, params)
  })

  ipcMain.handle('expense:update', (event, data) => {
    dbRun('UPDATE expenses SET title=?,amount=?,category=?,notes=?,expense_date=? WHERE id=?',
      [data.title, data.amount, data.category||'general', data.notes||'', data.expense_date, data.id])
    return { success: true }
  })

  ipcMain.handle('expense:delete', (event, id) => {
    dbRun('DELETE FROM expenses WHERE id = ?', [id])
    return { success: true }
  })
}

module.exports = { registerExpenseHandlers }

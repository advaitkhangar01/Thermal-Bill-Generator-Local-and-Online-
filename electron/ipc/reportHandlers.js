const { dbGet, dbAll } = require('../db/database')
const dayjs = require('dayjs')

function registerReportHandlers(ipcMain) {
  ipcMain.handle('report:daily', (event, date) => {
    const targetDate = date || dayjs().format('YYYY-MM-DD')

    const invoices = dbAll(
      `SELECT * FROM invoices WHERE date(created_at) = ? AND status = 'active' ORDER BY created_at DESC`,
      [targetDate])

    const totalBills   = invoices.length
    const totalRevenue = invoices.reduce((s, i) => s + (i.grand_total||0), 0)
    const cashCollected = invoices.filter(i => i.payment_mode === 'cash').reduce((s, i) => s + (i.amount_paid||0), 0)
    const upiCollected  = invoices.filter(i => i.payment_mode === 'upi').reduce((s, i) => s + (i.amount_paid||0), 0)
    const cardCollected = invoices.filter(i => i.payment_mode === 'card').reduce((s, i) => s + (i.amount_paid||0), 0)
    const pendingAmount = invoices.reduce((s, i) => s + (i.amount_due||0), 0)
    const gstCollected  = invoices.reduce((s, i) => s + (i.gst_amount||0), 0)

    const expRow = dbAll('SELECT amount FROM expenses WHERE expense_date = ?', [targetDate])
    const totalExpenses = expRow.reduce((s, e) => s + (e.amount||0), 0)

    return {
      date: targetDate, invoices,
      summary: { total_bills: totalBills, total_revenue: totalRevenue, cash_collected: cashCollected,
        upi_collected: upiCollected, card_collected: cardCollected,
        pending_amount: pendingAmount, gst_collected: gstCollected },
      total_expenses: totalExpenses,
    }
  })

  ipcMain.handle('report:monthly', (event, year, month) => {
    const now = dayjs()
    const y = year || now.year()
    const m = month || (now.month() + 1)
    const monthStr = `${y}-${String(m).padStart(2, '0')}`

    const invoices = dbAll(
      `SELECT * FROM invoices WHERE strftime('%Y-%m', created_at) = ? AND status = 'active'`,
      [monthStr])

    const totalBills    = invoices.length
    const totalRevenue  = invoices.reduce((s, i) => s + (i.grand_total||0), 0)
    const totalCollected = invoices.reduce((s, i) => s + (i.amount_paid||0), 0)
    const totalPending  = invoices.reduce((s, i) => s + (i.amount_due||0), 0)
    const totalGst      = invoices.reduce((s, i) => s + (i.gst_amount||0), 0)

    // Top customers
    const custMap = {}
    invoices.forEach(inv => {
      const key = inv.customer_name || 'Walk-in'
      if (!custMap[key]) custMap[key] = { name: key, mobile: inv.customer_mobile, bill_count: 0, total_spent: 0 }
      custMap[key].bill_count++
      custMap[key].total_spent += inv.grand_total || 0
    })
    const topCustomers = Object.values(custMap).sort((a, b) => b.total_spent - a.total_spent).slice(0, 10)

    // Daily breakdown
    const dayMap = {}
    invoices.forEach(inv => {
      const d = inv.created_at?.split(' ')[0] || inv.created_at?.split('T')[0]
      if (!dayMap[d]) dayMap[d] = { date: d, bill_count: 0, revenue: 0 }
      dayMap[d].bill_count++
      dayMap[d].revenue += inv.grand_total || 0
    })
    const dailyBreakdown = Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date))

    const expenseRows = dbAll(`SELECT amount FROM expenses WHERE strftime('%Y-%m', expense_date) = ?`, [monthStr])
    const totalExpenses = expenseRows.reduce((s, e) => s + (e.amount||0), 0)

    return {
      month: monthStr,
      summary: { total_bills: totalBills, total_revenue: totalRevenue, total_collected: totalCollected, total_pending: totalPending, total_gst: totalGst },
      topCustomers, dailyBreakdown, total_expenses: totalExpenses,
    }
  })

  ipcMain.handle('report:paymentSummary', () => {
    return dbAll(
      `SELECT * FROM invoices WHERE payment_status IN ('unpaid','partial') AND status = 'active' ORDER BY amount_due DESC`)
  })
}

module.exports = { registerReportHandlers }

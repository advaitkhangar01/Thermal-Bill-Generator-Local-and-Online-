const { dbRun, dbGet, dbAll, dbTransaction } = require('../db/database')
const dayjs = require('dayjs')

function generateInvoiceNumber(settings) {
  const currentFY = getCurrentFinancialYear()
  if (settings.financial_year !== currentFY) {
    dbRun('UPDATE settings SET financial_year = ?, invoice_counter = 1 WHERE id = 1', [currentFY])
    settings.invoice_counter = 1
    settings.financial_year = currentFY
  }
  const abbr = (settings.shop_name || 'BILL')
    .split(/\s+/).map(w => w[0]?.toUpperCase() || '').join('').substring(0, 4) || 'BILL'
  return `${abbr}/${settings.financial_year}/${String(settings.invoice_counter).padStart(4, '0')}`
}

function getCurrentFinancialYear() {
  const now = dayjs(); const m = now.month() + 1; const y = now.year()
  return m >= 4 ? `${String(y).slice(2)}-${String(y+1).slice(2)}` : `${String(y-1).slice(2)}-${String(y).slice(2)}`
}

function now() { return dayjs().format('YYYY-MM-DD HH:mm:ss') }

function registerInvoiceHandlers(ipcMain) {
  ipcMain.handle('invoice:getNextNumber', () => {
    const s = dbGet('SELECT * FROM settings WHERE id = 1')
    return { number: generateInvoiceNumber(s) }
  })

  ipcMain.handle('invoice:create', (event, data) => {
    return dbTransaction(() => {
      const settings = dbGet('SELECT * FROM settings WHERE id = 1')
      const invoiceNumber = generateInvoiceNumber(settings)
      const ts = now()

      dbRun(`INSERT INTO invoices (
          invoice_number, customer_id, customer_name, customer_mobile,
          bill_type, subtotal, discount_type, discount_value, discount_amount,
          gst_enabled, gst_rate, cgst_amount, sgst_amount, gst_amount,
          grand_total, payment_mode, payment_status, amount_paid, amount_due,
          notes, status, hindi_mode, created_at, updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [invoiceNumber, data.customer_id||null, data.customer_name||'', data.customer_mobile||'',
         data.bill_type||'retail', data.subtotal||0, data.discount_type||'flat',
         data.discount_value||0, data.discount_amount||0, data.gst_enabled?1:0,
         data.gst_rate||0, data.cgst_amount||0, data.sgst_amount||0, data.gst_amount||0,
         data.grand_total||0, data.payment_mode||'cash', data.payment_status||'paid',
         data.amount_paid||0, data.amount_due||0, data.notes||'',
         data.status||'active', data.hindi_mode?1:0, ts, ts])

      const inv = dbGet('SELECT id FROM invoices WHERE invoice_number = ?', [invoiceNumber])
      const invoiceId = inv.id

      if (data.items?.length) {
        data.items.forEach((item, idx) => {
          dbRun(`INSERT INTO invoice_items (invoice_id,item_name,hsn_code,qty,unit,rate,discount,total,sort_order)
                 VALUES (?,?,?,?,?,?,?,?,?)`,
            [invoiceId, item.item_name||'', item.hsn_code||'', item.qty||1,
             item.unit||'pcs', item.rate||0, item.discount||0, item.total||0, idx])
        })
      }

      dbRun('UPDATE settings SET invoice_counter = invoice_counter + 1 WHERE id = 1', [])

      if (data.customer_id && (data.payment_status === 'unpaid' || data.payment_status === 'partial')) {
        const due = data.payment_status === 'unpaid' ? data.grand_total : data.amount_due
        dbRun('UPDATE customers SET outstanding_balance = outstanding_balance + ?, updated_at = ? WHERE id = ?',
          [due, ts, data.customer_id])
      }

      return { success: true, id: invoiceId, invoice_number: invoiceNumber }
    })
  })

  ipcMain.handle('invoice:update', (event, data) => {
    return dbTransaction(() => {
      const ts = now()
      dbRun(`UPDATE invoices SET
          customer_name=?,customer_mobile=?,bill_type=?,subtotal=?,discount_type=?,
          discount_value=?,discount_amount=?,gst_enabled=?,gst_rate=?,cgst_amount=?,
          sgst_amount=?,gst_amount=?,grand_total=?,payment_mode=?,payment_status=?,
          amount_paid=?,amount_due=?,notes=?,status=?,updated_at=? WHERE id=?`,
        [data.customer_name||'', data.customer_mobile||'', data.bill_type||'retail',
         data.subtotal||0, data.discount_type||'flat', data.discount_value||0,
         data.discount_amount||0, data.gst_enabled?1:0, data.gst_rate||0,
         data.cgst_amount||0, data.sgst_amount||0, data.gst_amount||0,
         data.grand_total||0, data.payment_mode||'cash', data.payment_status||'paid',
         data.amount_paid||0, data.amount_due||0, data.notes||'', data.status||'active', ts, data.id])

      dbRun('DELETE FROM invoice_items WHERE invoice_id = ?', [data.id])
      if (data.items?.length) {
        data.items.forEach((item, idx) => {
          dbRun(`INSERT INTO invoice_items (invoice_id,item_name,hsn_code,qty,unit,rate,discount,total,sort_order)
                 VALUES (?,?,?,?,?,?,?,?,?)`,
            [data.id, item.item_name||'', item.hsn_code||'', item.qty||1,
             item.unit||'pcs', item.rate||0, item.discount||0, item.total||0, idx])
        })
      }
      return { success: true }
    })
  })

  ipcMain.handle('invoice:list', (event, filters = {}) => {
    let query = `SELECT * FROM invoices WHERE status != 'cancelled'`
    const params = []
    if (filters.search) {
      query += ` AND (invoice_number LIKE ? OR customer_name LIKE ? OR customer_mobile LIKE ?)`
      const s = `%${filters.search}%`; params.push(s, s, s)
    }
    if (filters.dateFrom) { query += ` AND date(created_at) >= ?`; params.push(filters.dateFrom) }
    if (filters.dateTo)   { query += ` AND date(created_at) <= ?`; params.push(filters.dateTo) }
    if (filters.paymentStatus) { query += ` AND payment_status = ?`; params.push(filters.paymentStatus) }
    query += ` ORDER BY created_at DESC`
    if (filters.limit) { query += ` LIMIT ?`; params.push(filters.limit) }
    return dbAll(query, params)
  })

  ipcMain.handle('invoice:get', (event, id) => {
    const invoice = dbGet('SELECT * FROM invoices WHERE id = ?', [id])
    if (!invoice) return null
    invoice.items = dbAll('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order', [id])
    return invoice
  })

  ipcMain.handle('invoice:delete', (event, id) => {
    dbRun("UPDATE invoices SET status = 'cancelled' WHERE id = ?", [id])
    return { success: true }
  })

  ipcMain.handle('invoice:getLast', () => {
    const invoice = dbGet(`SELECT * FROM invoices WHERE status = 'active' ORDER BY created_at DESC LIMIT 1`)
    if (!invoice) return null
    invoice.items = dbAll('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order', [invoice.id])
    return invoice
  })

  ipcMain.handle('invoice:duplicate', (event, id) => {
    const invoice = dbGet('SELECT * FROM invoices WHERE id = ?', [id])
    if (!invoice) return { success: false }
    const items = dbAll('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order', [id])
    return { success: true, invoice, items }
  })

  ipcMain.handle('invoice:addPayment', (event, data) => {
    return dbTransaction(() => {
      const ts = now()
      dbRun('INSERT INTO payments (invoice_id,amount,payment_mode,notes,paid_at) VALUES (?,?,?,?,?)',
        [data.invoice_id, data.amount, data.payment_mode||'cash', data.notes||'', ts])

      const invoice = dbGet('SELECT * FROM invoices WHERE id = ?', [data.invoice_id])
      const newPaid = (invoice.amount_paid||0) + data.amount
      const newDue = Math.max(0, invoice.grand_total - newPaid)
      const newStatus = newDue <= 0 ? 'paid' : 'partial'
      dbRun('UPDATE invoices SET amount_paid=?,amount_due=?,payment_status=?,updated_at=? WHERE id=?',
        [newPaid, newDue, newStatus, ts, data.invoice_id])

      if (invoice.customer_id) {
        dbRun('UPDATE customers SET outstanding_balance = MAX(0, outstanding_balance - ?) WHERE id = ?',
          [data.amount, invoice.customer_id])
      }
      return { success: true }
    })
  })

  ipcMain.handle('invoice:getPayments', (event, invoiceId) => {
    return dbAll('SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_at DESC', [invoiceId])
  })
}

module.exports = { registerInvoiceHandlers }

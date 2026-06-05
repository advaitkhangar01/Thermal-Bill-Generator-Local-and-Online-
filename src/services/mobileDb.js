import initSqlJs from 'sql.js'
import { Filesystem, Directory } from '@capacitor/filesystem'
import dayjs from 'dayjs'

let db = null
const DB_FILENAME = 'billbook.db'
let inTransaction = false
let isSaving = false
let pendingSave = false

const now = () => dayjs().format('YYYY-MM-DD HH:mm:ss')

// Helper standard query runners
function dbRun(sql, params = []) {
  if (!db) throw new Error('Database not initialized')
  db.run(sql, params)
  if (!inTransaction) {
    saveDatabase()
  }
  return { changes: db.getRowsModified(), lastInsertRowid: getLastInsertId() }
}

function getLastInsertId() {
  const result = db.exec('SELECT last_insert_rowid()')
  return result[0]?.values[0]?.[0] || null
}

function dbGet(sql, params = []) {
  if (!db) throw new Error('Database not initialized')
  const result = db.exec(sql, params)
  if (!result.length || !result[0].values.length) return undefined
  const cols = result[0].columns
  const row = result[0].values[0]
  return Object.fromEntries(cols.map((c, i) => [c, row[i]]))
}

function dbAll(sql, params = []) {
  if (!db) throw new Error('Database not initialized')
  const result = db.exec(sql, params)
  if (!result.length) return []
  const cols = result[0].columns
  return result[0].values.map(row => Object.fromEntries(cols.map((c, i) => [c, row[i]])))
}

function dbExec(sql) {
  if (!db) throw new Error('Database not initialized')
  db.run(sql)
  if (!inTransaction) {
    saveDatabase()
  }
}

// Convert byte array to base64 string
function uint8ToBase64(uint8) {
  let binary = ''
  const len = uint8.byteLength
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(uint8[i])
  }
  return btoa(binary)
}

// Convert base64 string to byte array
function base64ToUint8(base64) {
  const binaryString = atob(base64)
  const len = binaryString.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }
  return bytes
}

// Transaction execution wrapper
export function dbTransaction(callback) {
  if (!db) throw new Error('Database not initialized')
  if (inTransaction) {
    return callback() // Support implicit nested execution
  }

  inTransaction = true
  db.run('BEGIN TRANSACTION')
  try {
    const result = callback()
    db.run('COMMIT')
    inTransaction = false
    saveDatabase() // Trigger disk sync on successful commit
    return result
  } catch (err) {
    try {
      db.run('ROLLBACK')
      console.log('[Mobile DB] Transaction rolled back successfully due to error')
    } catch (rollbackErr) {
      console.error('[Mobile DB] Failed to rollback transaction:', rollbackErr)
    }
    inTransaction = false
    throw err
  }
}

export async function initMobileDatabase() {
  const SQL = await initSqlJs({
    locateFile: file => `/${file}` // Fetch from Vite public asset folder offline
  })

  let loaded = false

  // Try loading main database file
  try {
    const fileResult = await Filesystem.readFile({
      path: DB_FILENAME,
      directory: Directory.Documents
    })
    if (!fileResult || !fileResult.data) {
      throw new Error('Database file is empty')
    }
    const bytes = base64ToUint8(fileResult.data)
    db = new SQL.Database(bytes)
    db.run('SELECT 1') // Format check
    loaded = true
    console.log('[Mobile DB] Loaded successfully from main path')
  } catch (err) {
    console.error('[Mobile DB] Main database file failed to load, attempting recovery:', err)

    // Rename corrupted DB to .corrupted-[timestamp]
    try {
      const timestamp = Date.now()
      await Filesystem.rename({
        from: DB_FILENAME,
        to: `${DB_FILENAME}.corrupted-${timestamp}`,
        directory: Directory.Documents
      })
    } catch (renameErr) {
      console.error('[Mobile DB] Failed to rename corrupted database:', renameErr)
    }

    // Try loading backup file
    try {
      console.log('[Mobile DB] Restoring from backup file...')
      const backupResult = await Filesystem.readFile({
        path: DB_FILENAME + '.bak',
        directory: Directory.Documents
      })
      const bytes = base64ToUint8(backupResult.data)
      db = new SQL.Database(bytes)
      db.run('SELECT 1') // Format check

      // Write backup back to main database file path
      await Filesystem.writeFile({
        path: DB_FILENAME,
        data: backupResult.data,
        directory: Directory.Documents
      })
      loaded = true
      console.log('[Mobile DB] Successfully recovered from backup file!')
    } catch (backupErr) {
      console.error('[Mobile DB] Backup database also failed to load:', backupErr)
    }
  }

  if (!loaded) {
    console.log('[Mobile DB] Initializing clean new database')
    db = new SQL.Database()
  }

  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON')

  runMigrations()

  // Save database on success
  await saveDatabase()
}

async function saveDatabase() {
  if (!db) return
  if (inTransaction) return // Suppress write during active transaction

  if (isSaving) {
    pendingSave = true
    return
  }

  isSaving = true
  try {
    const binaryArray = db.export()
    const base64Data = uint8ToBase64(binaryArray)
    const tempPath = DB_FILENAME + '.tmp'

    // 1. Write to temp file
    await Filesystem.writeFile({
      path: tempPath,
      data: base64Data,
      directory: Directory.Documents
    })

    // 2. Atomic rename
    try {
      await Filesystem.rename({
        from: tempPath,
        to: DB_FILENAME,
        directory: Directory.Documents
      })
    } catch (renameErr) {
      console.warn('[Mobile DB] Rename failed, falling back to direct write:', renameErr)
      await Filesystem.writeFile({
        path: DB_FILENAME,
        data: base64Data,
        directory: Directory.Documents
      })
    }

    // 3. Keep updated backup file copy
    try {
      await Filesystem.writeFile({
        path: DB_FILENAME + '.bak',
        data: base64Data,
        directory: Directory.Documents
      })
    } catch (bakErr) {
      console.error('[Mobile DB] Failed to save backup copy:', bakErr)
    }
  } catch (err) {
    console.error('[Mobile DB] Failed to save database:', err)
  } finally {
    isSaving = false
    if (pendingSave) {
      pendingSave = false
      saveDatabase() // Trigger pending save
    }
  }
}

function runMigrations() {
  dbExec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version INTEGER NOT NULL UNIQUE,
      applied_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)

  const row = dbGet('SELECT MAX(version) as v FROM _migrations')
  const currentVersion = row?.v || 0

  const migrations = [
    { version: 1, fn: getMigration1 },
  ]

  for (const m of migrations) {
    if (m.version > currentVersion) {
      dbExec(m.fn())
      dbRun('INSERT INTO _migrations (version) VALUES (?)', [m.version])
      console.log(`[Mobile DB] Applied migration v${m.version}`)
    }
  }
}

function getMigration1() {
  return `
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      shop_name TEXT NOT NULL DEFAULT 'My Shop',
      shop_address TEXT DEFAULT '',
      shop_mobile TEXT DEFAULT '',
      shop_gstin TEXT DEFAULT '',
      shop_logo TEXT DEFAULT NULL,
      invoice_prefix TEXT DEFAULT 'BILL',
      invoice_counter INTEGER DEFAULT 1,
      financial_year TEXT DEFAULT '25-26',
      gst_enabled INTEGER DEFAULT 0,
      default_gst_rate REAL DEFAULT 18.0,
      printer_type TEXT DEFAULT 'thermal_80',
      printer_name TEXT DEFAULT NULL,
      paper_size TEXT DEFAULT '80mm',
      copies INTEGER DEFAULT 1,
      footer_message TEXT DEFAULT 'Thank you for your business!',
      invoice_theme TEXT DEFAULT 'classic',
      pin_hash TEXT DEFAULT NULL,
      app_version TEXT DEFAULT '1.0.0',
      setup_complete INTEGER DEFAULT 0,
      hindi_mode INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    INSERT OR IGNORE INTO settings (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mobile TEXT DEFAULT '',
      address TEXT DEFAULT '',
      gstin TEXT DEFAULT '',
      outstanding_balance REAL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT DEFAULT '',
      customer_mobile TEXT DEFAULT '',
      bill_type TEXT DEFAULT 'retail',
      subtotal REAL NOT NULL DEFAULT 0,
      discount_type TEXT DEFAULT 'flat',
      discount_value REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      gst_enabled INTEGER DEFAULT 0,
      gst_rate REAL DEFAULT 0,
      gst_amount REAL DEFAULT 0,
      cgst_amount REAL DEFAULT 0,
      sgst_amount REAL DEFAULT 0,
      grand_total REAL NOT NULL DEFAULT 0,
      payment_mode TEXT DEFAULT 'cash',
      payment_status TEXT DEFAULT 'paid',
      amount_paid REAL DEFAULT 0,
      amount_due REAL DEFAULT 0,
      notes TEXT DEFAULT '',
      status TEXT DEFAULT 'active',
      hindi_mode INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      item_name TEXT NOT NULL,
      hsn_code TEXT DEFAULT '',
      qty REAL NOT NULL DEFAULT 1,
      unit TEXT DEFAULT 'pcs',
      rate REAL NOT NULL DEFAULT 0,
      discount REAL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      payment_mode TEXT DEFAULT 'cash',
      notes TEXT DEFAULT '',
      paid_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT DEFAULT 'general',
      notes TEXT DEFAULT '',
      expense_date TEXT DEFAULT (date('now','localtime')),
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_invoices_created_at ON invoices(created_at);
    CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_customers_mobile ON customers(mobile);
  `
}

// INVOICE GEN LOGIC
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
  const now = dayjs()
  const m = now.month() + 1
  const y = now.year()
  return m >= 4 ? `${String(y).slice(2)}-${String(y+1).slice(2)}` : `${String(y-1).slice(2)}-${String(y).slice(2)}`
}

// Mobile database operations API mimicking the Electron IPC handlers
export const mobileDb = {
  settings: {
    get: async () => {
      return dbGet('SELECT * FROM settings WHERE id = 1')
    },
    update: async (data) => {
      const allowed = [
        'shop_name', 'shop_address', 'shop_mobile', 'shop_gstin', 'shop_logo',
        'invoice_prefix', 'gst_enabled', 'default_gst_rate', 'printer_type',
        'printer_name', 'paper_size', 'copies', 'footer_message', 'invoice_theme',
        'pin_hash', 'setup_complete', 'hindi_mode', 'financial_year'
      ]
      const fields = Object.keys(data).filter(k => allowed.includes(k))
      if (fields.length === 0) return { success: false }

      const setClauses = fields.map(f => `${f} = ?`).join(', ')
      const values = [...fields.map(f => data[f]), now()]
      dbRun(`UPDATE settings SET ${setClauses}, updated_at = ? WHERE id = 1`, values)
      return { success: true }
    },
    isSetupComplete: async () => {
      const row = dbGet('SELECT setup_complete FROM settings WHERE id = 1')
      return { complete: row?.setup_complete === 1 }
    }
  },

  invoice: {
    getNextNumber: async () => {
      const s = dbGet('SELECT * FROM settings WHERE id = 1')
      return { number: generateInvoiceNumber(s) }
    },
    create: async (data) => {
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
    },
    update: async (data) => {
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
    },
    list: async (filters = {}) => {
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
    },
    get: async (id) => {
      const invoice = dbGet('SELECT * FROM invoices WHERE id = ?', [id])
      if (!invoice) return null
      invoice.items = dbAll('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order', [id])
      return invoice
    },
    delete: async (id) => {
      dbRun("UPDATE invoices SET status = 'cancelled' WHERE id = ?", [id])
      return { success: true }
    },
    getLast: async () => {
      const invoice = dbGet(`SELECT * FROM invoices WHERE status = 'active' ORDER BY created_at DESC LIMIT 1`)
      if (!invoice) return null
      invoice.items = dbAll('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order', [invoice.id])
      return invoice
    },
    duplicate: async (id) => {
      const invoice = dbGet('SELECT * FROM invoices WHERE id = ?', [id])
      if (!invoice) return { success: false }
      const items = dbAll('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order', [id])
      return { success: true, invoice, items }
    },
    addPayment: async (data) => {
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
    },
    getPayments: async (invoiceId) => {
      return dbAll('SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_at DESC', [invoiceId])
    }
  },

  customer: {
    search: async (query) => {
      const s = `%${query || ''}%`
      return dbAll('SELECT * FROM customers WHERE name LIKE ? OR mobile LIKE ? ORDER BY name ASC LIMIT 20', [s, s])
    },
    list: async (filters = {}) => {
      let query = 'SELECT * FROM customers WHERE 1=1'
      const params = []
      if (filters.search) {
        query += ' AND (name LIKE ? OR mobile LIKE ?)'
        const s = `%${filters.search}%`; params.push(s, s)
      }
      query += ' ORDER BY name ASC'
      if (filters.limit) { query += ' LIMIT ?'; params.push(filters.limit) }
      return dbAll(query, params)
    },
    create: async (data) => {
      const ts = now()
      dbRun('INSERT INTO customers (name,mobile,address,gstin,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?)',
        [data.name||'', data.mobile||'', data.address||'', data.gstin||'', data.notes||'', ts, ts])
      const row = dbGet('SELECT id FROM customers WHERE name = ? ORDER BY id DESC LIMIT 1', [data.name])
      return { success: true, id: row?.id }
    },
    update: async (data) => {
      dbRun('UPDATE customers SET name=?,mobile=?,address=?,gstin=?,notes=?,updated_at=? WHERE id=?',
        [data.name, data.mobile||'', data.address||'', data.gstin||'', data.notes||'', now(), data.id])
      return { success: true }
    },
    get: async (id) => {
      const customer = dbGet('SELECT * FROM customers WHERE id = ?', [id])
      if (!customer) return null
      customer.invoices = dbAll(
        `SELECT id,invoice_number,grand_total,payment_status,amount_due,created_at
         FROM invoices WHERE customer_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 20`, [id])
      return customer
    },
    getOutstanding: async () => {
      return dbAll('SELECT * FROM customers WHERE outstanding_balance > 0 ORDER BY outstanding_balance DESC')
    }
  },

  expense: {
    create: async (data) => {
      const ts = now()
      dbRun('INSERT INTO expenses (title,amount,category,notes,expense_date,created_at) VALUES (?,?,?,?,?,?)',
        [data.title||'', data.amount||0, data.category||'general', data.notes||'',
         data.expense_date || dayjs().format('YYYY-MM-DD'), ts])
      return { success: true }
    },
    list: async (filters = {}) => {
      let query = 'SELECT * FROM expenses WHERE 1=1'
      const params = []
      if (filters.dateFrom) { query += ' AND expense_date >= ?'; params.push(filters.dateFrom) }
      if (filters.dateTo)   { query += ' AND expense_date <= ?'; params.push(filters.dateTo) }
      if (filters.category) { query += ' AND category = ?'; params.push(filters.category) }
      query += ' ORDER BY expense_date DESC, created_at DESC'
      return dbAll(query, params)
    },
    update: async (data) => {
      dbRun('UPDATE expenses SET title=?,amount=?,category=?,notes=?,expense_date=? WHERE id=?',
        [data.title, data.amount, data.category||'general', data.notes||'', data.expense_date, data.id])
      return { success: true }
    },
    delete: async (id) => {
      dbRun('DELETE FROM expenses WHERE id = ?', [id])
      return { success: true }
    }
  },

  report: {
    daily: async (date) => {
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
    },
    monthly: async (year, month) => {
      const nowTime = dayjs()
      const y = year || nowTime.year()
      const m = month || (nowTime.month() + 1)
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
    },
    paymentSummary: async () => {
      return dbAll(
        `SELECT * FROM invoices WHERE payment_status IN ('unpaid','partial') AND status = 'active' ORDER BY amount_due DESC`)
    }
  },

  backup: {
    export: async () => {
      return { success: false, error: 'Backup not supported on mobile browser. Please save a screenshot or use cloud sync.' }
    },
    import: async () => {
      return { success: false, error: 'Restore not supported on mobile browser.' }
    }
  }
}

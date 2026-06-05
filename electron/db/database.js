const path = require('path')
const fs = require('fs')
const { app } = require('electron')
const dayjs = require('dayjs')

let db = null
let SQL = null
let inTransaction = false
let wasRecovered = false

function getDbPath() {
  const userDataPath = app.getPath('userData')
  return path.join(userDataPath, 'billbook.db')
}

function createBackup(dbPath) {
  try {
    const backupsDir = path.join(path.dirname(dbPath), 'backups')
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true })
    }

    const todayStr = dayjs().format('YYYY-MM-DD')
    const targetBackupPath = path.join(backupsDir, `billbook-backup-${todayStr}.db`)

    // If today's backup already exists, we do not overwrite to save write cycles
    if (fs.existsSync(targetBackupPath)) {
      return
    }

    fs.copyFileSync(dbPath, targetBackupPath)
    console.log(`[DB] Created daily backup: ${targetBackupPath}`)

    // Keep only last 5 backups
    const files = fs.readdirSync(backupsDir)
      .filter(f => f.startsWith('billbook-backup-') && f.endsWith('.db'))
      .map(f => ({ name: f, path: path.join(backupsDir, f), mtime: fs.statSync(path.join(backupsDir, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime) // newest first

    if (files.length > 5) {
      for (let i = 5; i < files.length; i++) {
        try {
          fs.unlinkSync(files[i].path)
          console.log(`[DB] Removed old backup: ${files[i].path}`)
        } catch (unlinkErr) {
          console.error('[DB] Failed to delete backup file:', unlinkErr)
        }
      }
    }
  } catch (err) {
    console.error('[DB] Failed to create rolling backup:', err)
  }
}

async function initDatabase() {
  const initSqlJs = require('sql.js')
  SQL = await initSqlJs()

  const dbPath = getDbPath()
  let loaded = false

  // Load existing DB or restore from backup if corrupted
  if (fs.existsSync(dbPath)) {
    try {
      const fileBuffer = fs.readFileSync(dbPath)
      if (fileBuffer.length === 0) {
        throw new Error('Database file is empty (0 bytes)')
      }
      db = new SQL.Database(fileBuffer)
      db.run('SELECT 1') // Quick format test
      loaded = true
      console.log('[DB] Database loaded successfully')
    } catch (err) {
      console.error('[DB] Database load failed or corrupted. Running disaster recovery.', err)

      // Backup the corrupted database for recovery/investigation
      const timestamp = Date.now()
      const corruptedPath = `${dbPath}.corrupted-${timestamp}`
      try {
        fs.renameSync(dbPath, corruptedPath)
        console.warn(`[DB] Renamed corrupted database to: ${corruptedPath}`)
      } catch (renameErr) {
        console.error('[DB] Failed to rename corrupted database:', renameErr)
      }

      // Try to recover from the latest daily backup
      const backupsDir = path.join(path.dirname(dbPath), 'backups')
      if (fs.existsSync(backupsDir)) {
        try {
          const files = fs.readdirSync(backupsDir)
            .filter(f => f.startsWith('billbook-backup-') && f.endsWith('.db'))
            .map(f => ({ name: f, path: path.join(backupsDir, f), mtime: fs.statSync(path.join(backupsDir, f)).mtimeMs }))
            .sort((a, b) => b.mtime - a.mtime) // newest first

          for (const backup of files) {
            try {
              console.log(`[DB] Attempting restoration from backup: ${backup.path}`)
              const backupBuffer = fs.readFileSync(backup.path)
              db = new SQL.Database(backupBuffer)
              db.run('SELECT 1') // format check

              // Successfully loaded! Copy back to main path
              fs.writeFileSync(dbPath, backupBuffer)
              loaded = true
              wasRecovered = true
              console.log(`[DB] Successfully recovered database from backup: ${backup.name}`)
              break
            } catch (backupErr) {
              console.error(`[DB] Backup file ${backup.name} failed to load:`, backupErr)
            }
          }
        } catch (dirErr) {
          console.error('[DB] Failed to read backups directory:', dirErr)
        }
      }
    }
  }

  if (!loaded) {
    console.log('[DB] Initializing fresh/blank database')
    db = new SQL.Database()
  }

  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON')

  runMigrations()

  // Make a daily backup of the known-good state
  if (loaded && fs.existsSync(dbPath)) {
    createBackup(dbPath)
  }

  return db
}

function wasDbRecovered() {
  return wasRecovered
}

function saveDatabase() {
  if (!db) return
  if (inTransaction) return // Suppress write during active transaction

  const dbPath = getDbPath()
  const tempPath = dbPath + '.tmp'
  try {
    const data = db.export()
    const buffer = Buffer.from(data)
    
    // 1. Write to temp file
    fs.writeFileSync(tempPath, buffer)
    
    // 2. Force OS flush to storage
    const fd = fs.openSync(tempPath, 'r+')
    fs.fsyncSync(fd)
    fs.closeSync(fd)
    
    // 3. Atomic replace
    fs.renameSync(tempPath, dbPath)
  } catch (err) {
    console.error('[DB] Atomic save failed, attempting fallback direct save:', err)
    try {
      const data = db.export()
      fs.writeFileSync(dbPath, Buffer.from(data))
    } catch (innerErr) {
      console.error('[DB] Critical: Direct database save failed as well:', innerErr)
    }
  }
}

function getDb() {
  if (!db) throw new Error('Database not initialized')
  return db
}

// Transaction execution wrapper
function dbTransaction(callback) {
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
      console.log('[DB] Transaction rolled back successfully due to error')
    } catch (rollbackErr) {
      console.error('[DB] Failed to rollback transaction:', rollbackErr)
    }
    inTransaction = false
    throw err
  }
}

// Compatibility wrappers to mimic better-sqlite3 synchronous API
function dbRun(sql, params = []) {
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
  const result = db.exec(sql, params)
  if (!result.length || !result[0].values.length) return undefined
  const cols = result[0].columns
  const row = result[0].values[0]
  return Object.fromEntries(cols.map((c, i) => [c, row[i]]))
}

function dbAll(sql, params = []) {
  const result = db.exec(sql, params)
  if (!result.length) return []
  const cols = result[0].columns
  return result[0].values.map(row => Object.fromEntries(cols.map((c, i) => [c, row[i]])))
}

function dbExec(sql) {
  db.run(sql)
  if (!inTransaction) {
    saveDatabase()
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
      console.log(`[DB] Applied migration v${m.version}`)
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
      cgst_amount REAL DEFAULT 0,
      sgst_amount REAL DEFAULT 0,
      gst_amount REAL DEFAULT 0,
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

module.exports = { initDatabase, getDb, getDbPath, saveDatabase, dbRun, dbGet, dbAll, dbExec, dbTransaction, wasDbRecovered }

import React, { useState, useEffect, useRef, useCallback } from 'react'

export default function CustomerSearch({ value, onChange, hindiMode }) {
  const [query, setQuery] = useState(value?.name || '')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const inputRef = useRef()
  const dropdownRef = useRef()

  useEffect(() => {
    setQuery(value?.name || '')
  }, [value?.name])

  const search = useCallback(async (q) => {
    if (!q.trim() || q.length < 1) { setResults([]); setOpen(false); return }
    const res = await window.api.customer.search(q)
    setResults(res)
    setOpen(res.length > 0 || q.length >= 2)
  }, [])

  const handleInput = (e) => {
    const q = e.target.value
    setQuery(q)
    onChange({ name: q, mobile: value?.mobile || '', id: null })
    search(q)
  }

  const select = (customer) => {
    setQuery(customer.name)
    onChange({ name: customer.name, mobile: customer.mobile, id: customer.id })
    setOpen(false)
    setResults([])
  }

  const createNew = async () => {
    if (!query.trim()) return
    setCreating(true)
    try {
      const res = await window.api.customer.create({ name: query, mobile: value?.mobile || '' })
      onChange({ name: query, mobile: value?.mobile || '', id: res.id })
      setOpen(false)
    } finally {
      setCreating(false)
    }
  }

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (!dropdownRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div className="form-group" style={{ position: 'relative' }} ref={dropdownRef}>
      <label className="form-label">Customer Name</label>
      <input
        ref={inputRef}
        className="form-input"
        type="text"
        placeholder={hindiMode ? 'ग्राहक का नाम / Customer Name' : 'Type name to search or add new...'}
        value={query}
        onChange={handleInput}
        onFocus={() => query && search(query)}
        autoComplete="off"
        id="customer-name"
      />
      {/* Walk-in badge */}
      {!value?.id && !query && (
        <span style={{
          position: 'absolute', right: '12px', top: '38px',
          fontSize: '0.7rem', color: 'var(--text-muted)',
          background: 'var(--bg-elevated)', padding: '2px 8px', borderRadius: '999px'
        }}>Walk-in</span>
      )}
      {value?.id && (
        <span style={{
          position: 'absolute', right: '12px', top: '38px',
          fontSize: '0.7rem', color: 'var(--success)',
          background: 'var(--success-light)', padding: '2px 8px', borderRadius: '999px'
        }}>✓ Saved</span>
      )}

      {open && (
        <div className="customer-dropdown">
          {results.map(c => (
            <div key={c.id} className="customer-option" onClick={() => select(c)}>
              <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{c.name}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {c.mobile && `📱 ${c.mobile}`}
                {c.outstanding_balance > 0 && (
                  <span style={{ color: 'var(--warning)', marginLeft: 8 }}>
                    Due: ₹{c.outstanding_balance.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            </div>
          ))}
          {query.length >= 2 && (
            <div className="customer-option customer-create" onClick={createNew}>
              {creating ? '...' : `➕ Add "${query}" as new customer`}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

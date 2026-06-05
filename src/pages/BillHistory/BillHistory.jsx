import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'

const PAYMENT_STATUS_MAP = {
  paid:    { cls: 'badge-success', label: 'Paid' },
  unpaid:  { cls: 'badge-danger',  label: 'Unpaid' },
  partial: { cls: 'badge-warning', label: 'Partial' },
  draft:   { cls: 'badge-muted',   label: 'Draft' },
}

const PAYMENT_MODE_MAP = {
  cash: '💵 Cash', upi: '📱 UPI', card: '💳 Card', credit: '📋 Credit',
}

export default function BillHistory() {
  const navigate = useNavigate()
  const [bills, setBills] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const PER_PAGE = 20

  const load = async () => {
    setLoading(true)
    try {
      const data = await window.api.invoice.list({ search, dateFrom, dateTo, paymentStatus: statusFilter || undefined })
      setBills(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [search, dateFrom, dateTo, statusFilter])

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    if (!window.confirm('Delete this bill?')) return
    await window.api.invoice.delete(id)
    load()
  }

  const paged = bills.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const totalPages = Math.ceil(bills.length / PER_PAGE)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, animation: 'fadeIn 200ms ease' }}>
      <div className="page-header">
        <div>
          <h1>Bill History</h1>
          <p>{bills.length} invoice{bills.length !== 1 ? 's' : ''} found</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/new-bill')} id="btn-new-bill">
          ➕ New Bill
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-bar" style={{ flex: '1 1 220px', minWidth: 200 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            placeholder="Invoice no, customer, mobile..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            id="history-search"
          />
        </div>
        <input className="form-input" type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ width: 150 }} title="From date" id="filter-from" />
        <input className="form-input" type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={{ width: 150 }} title="To date" id="filter-to" />
        <select className="form-input form-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ width: 140 }} id="filter-status">
          <option value="">All Status</option>
          <option value="paid">Paid</option>
          <option value="unpaid">Unpaid</option>
          <option value="partial">Partial</option>
        </select>
        {(search || dateFrom || dateTo || statusFilter) && (
          <button className="btn btn-ghost" onClick={() => { setSearch(''); setDateFrom(''); setDateTo(''); setStatusFilter('') }}>
            ✕ Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
          </div>
        ) : paged.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📄</div>
            <h3>No bills found</h3>
            <p>Try adjusting your filters or create a new bill</p>
            <button className="btn btn-primary" onClick={() => navigate('/new-bill')}>Create Bill</button>
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice No.</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map(bill => {
                  const { cls, label } = PAYMENT_STATUS_MAP[bill.payment_status] || { cls: 'badge-muted', label: bill.payment_status }
                  return (
                    <tr key={bill.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/bills/${bill.id}`)}>
                      <td>
                        <span style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '0.82rem', fontFamily: 'var(--font-mono)' }}>
                          {bill.invoice_number}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        {formatDate(bill.created_at)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, fontSize: '0.875rem' }}>{bill.customer_name || 'Walk-in'}</div>
                        {bill.customer_mobile && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{bill.customer_mobile}</div>}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>₹{Number(bill.grand_total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                        {bill.payment_status === 'partial' && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--warning)' }}>Due: ₹{Number(bill.amount_due).toLocaleString('en-IN')}</div>
                        )}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {PAYMENT_MODE_MAP[bill.payment_mode] || bill.payment_mode}
                      </td>
                      <td><span className={`badge ${cls}`}>{label}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
                          <button className="btn btn-ghost btn-icon-sm" title="View" onClick={() => navigate(`/bills/${bill.id}`)} id={`view-${bill.id}`}>👁</button>
                          <button className="btn btn-ghost btn-icon-sm" title="Edit" onClick={() => navigate(`/new-bill/${bill.id}`)} id={`edit-${bill.id}`}>✏️</button>
                          <button className="btn btn-ghost btn-icon-sm" title="Delete"
                            style={{ color: 'var(--danger)' }}
                            onClick={(e) => handleDelete(e, bill.id)}
                            id={`delete-${bill.id}`}>🗑</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
          <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.85rem', color: 'var(--text-muted)', padding: '0 8px' }}>
            Page {page} of {totalPages}
          </span>
          <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}
    </div>
  )
}

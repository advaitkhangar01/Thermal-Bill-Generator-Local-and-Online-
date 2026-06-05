import React, { useState, useEffect } from 'react'
import { formatCurrency } from '@/utils/format'

const CATEGORIES = ['general', 'rent', 'electricity', 'transport', 'staff', 'purchase', 'maintenance', 'other']

function Modal({ open, onClose, children }) {
  if (!open) return null
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null) // null | 'add' | 'edit' | 'detail'
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState({ name: '', mobile: '', address: '', gstin: '' })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const load = async () => {
    setLoading(true)
    const data = await window.api.customer.list({ search })
    setCustomers(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => { load() }, [search])

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type }); setTimeout(() => setToast(null), 2500)
  }

  const openAdd = () => {
    setForm({ name: '', mobile: '', address: '', gstin: '' })
    setModal('add')
  }

  const openEdit = (c) => {
    setForm({ name: c.name, mobile: c.mobile || '', address: c.address || '', gstin: c.gstin || '' })
    setSelected(c)
    setModal('edit')
  }

  const openDetail = async (c) => {
    const detail = await window.api.customer.get(c.id)
    setSelected(detail)
    setModal('detail')
  }

  const handleSave = async () => {
    if (!form.name.trim()) return
    setSaving(true)
    try {
      if (modal === 'add') {
        await window.api.customer.create(form)
        showToast('Customer added')
      } else {
        await window.api.customer.update({ ...form, id: selected.id })
        showToast('Customer updated')
      }
      setModal(null)
      load()
    } finally { setSaving(false) }
  }

  const totalOutstanding = customers.reduce((s, c) => s + (parseFloat(c.outstanding_balance) || 0), 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, animation: 'fadeIn 200ms ease' }}>
      <div className="page-header">
        <div>
          <h1>Customers</h1>
          <p>{customers.length} customers{totalOutstanding > 0 ? ` · ₹${totalOutstanding.toLocaleString('en-IN')} outstanding` : ''}</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd} id="btn-add-customer">➕ Add Customer</button>
      </div>

      {/* Search */}
      <div className="search-bar" style={{ maxWidth: 400 }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input placeholder="Search by name or mobile..." value={search} onChange={e => setSearch(e.target.value)} id="customer-search" />
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><div className="spinner" style={{ width: 32, height: 32 }} /></div>
        ) : customers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <h3>No customers yet</h3>
            <p>Add your first customer to track bills and payments</p>
            <button className="btn btn-primary" onClick={openAdd}>Add Customer</button>
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th><th>Mobile</th><th>Address</th><th>Outstanding</th><th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map(c => (
                  <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => openDetail(c)}>
                    <td><div style={{ fontWeight: 600 }}>{c.name}</div></td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{c.mobile || '—'}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.address || '—'}</td>
                    <td>
                      {parseFloat(c.outstanding_balance) > 0
                        ? <span className="badge badge-danger">₹{Number(c.outstanding_balance).toLocaleString('en-IN')}</span>
                        : <span className="badge badge-success">Clear</span>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
                        <button className="btn btn-ghost btn-icon-sm" onClick={() => openEdit(c)} title="Edit" id={`edit-cust-${c.id}`}>✏️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal open={modal === 'add' || modal === 'edit'} onClose={() => setModal(null)}>
        <div className="modal-header">
          <h3>{modal === 'add' ? '➕ Add Customer' : '✏️ Edit Customer'}</h3>
          <button className="btn btn-ghost btn-icon-sm" onClick={() => setModal(null)}>✕</button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Name *</label>
            <input className="form-input" placeholder="Customer name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus id="cust-name" />
          </div>
          <div className="form-group">
            <label className="form-label">Mobile</label>
            <input className="form-input" type="tel" placeholder="9876543210" value={form.mobile} onChange={e => setForm(f => ({ ...f, mobile: e.target.value }))} id="cust-mobile" />
          </div>
          <div className="form-group">
            <label className="form-label">Address</label>
            <textarea className="form-input" placeholder="Address..." value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} rows={2} id="cust-address" />
          </div>
          <div className="form-group">
            <label className="form-label">GSTIN (optional)</label>
            <input className="form-input" placeholder="22AAAAA0000A1Z5" value={form.gstin} onChange={e => setForm(f => ({ ...f, gstin: e.target.value.toUpperCase() }))} id="cust-gstin" />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !form.name.trim()} id="btn-save-customer">
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal open={modal === 'detail'} onClose={() => setModal(null)}>
        {selected && (
          <>
            <div className="modal-header">
              <div>
                <h3>{selected.name}</h3>
                {selected.mobile && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>📱 {selected.mobile}</p>}
              </div>
              <button className="btn btn-ghost btn-icon-sm" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {selected.outstanding_balance > 0 && (
                <div style={{ background: 'var(--danger-light)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '12px 16px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--danger)', fontSize: '1.1rem' }}>₹{Number(selected.outstanding_balance).toLocaleString('en-IN')} Outstanding</div>
                </div>
              )}
              {selected.invoices?.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 8 }}>Recent Bills</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {selected.invoices.slice(0, 5).map(inv => (
                      <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', padding: '6px 0', borderBottom: '1px solid var(--border-light)' }}>
                        <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{inv.invoice_number}</span>
                        <span style={{ fontWeight: 600 }}>₹{Number(inv.grand_total).toFixed(2)}</span>
                        <span className={`badge ${inv.payment_status === 'paid' ? 'badge-success' : inv.payment_status === 'partial' ? 'badge-warning' : 'badge-danger'}`}>
                          {inv.payment_status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => { openEdit(selected); }}>✏️ Edit</button>
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Close</button>
            </div>
          </>
        )}
      </Modal>

      {toast && <div className="toast-container"><div className={`toast toast-${toast.type}`}>{toast.msg}</div></div>}
    </div>
  )
}

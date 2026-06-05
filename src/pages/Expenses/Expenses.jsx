import React, { useState, useEffect } from 'react'
import { todayStr } from '@/utils/format'

const CATEGORIES = [
  { value: 'general',     label: 'General',     color: '#6B6B90' },
  { value: 'rent',        label: 'Rent',         color: '#3B82F6' },
  { value: 'electricity', label: 'Electricity',  color: '#F59E0B' },
  { value: 'transport',   label: 'Transport',    color: '#8B5CF6' },
  { value: 'staff',       label: 'Staff',        color: '#22C55E' },
  { value: 'purchase',    label: 'Purchase',     color: '#FF6B35' },
  { value: 'maintenance', label: 'Maintenance',  color: '#EF4444' },
  { value: 'other',       label: 'Other',        color: '#A0A0C8' },
]

const catColor = (val) => CATEGORIES.find(c => c.value === val)?.color || '#6B6B90'
const catLabel = (val) => CATEGORIES.find(c => c.value === val)?.label || val

function Modal({ open, onClose, children }) {
  if (!open) return null
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  )
}

export default function Expenses() {
  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [catFilter, setCatFilter] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ title: '', amount: '', category: 'general', notes: '', expense_date: todayStr() })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  // Current month filter by default
  const now = new Date()
  const [dateFrom, setDateFrom] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`)
  const [dateTo, setDateTo] = useState(todayStr())

  const load = async () => {
    setLoading(true)
    const data = await window.api.expense.list({ dateFrom, dateTo, category: catFilter || undefined })
    setExpenses(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => { load() }, [dateFrom, dateTo, catFilter])

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type }); setTimeout(() => setToast(null), 2400)
  }

  const openAdd = () => {
    setForm({ title: '', amount: '', category: 'general', notes: '', expense_date: todayStr() })
    setEditing(null)
    setModal(true)
  }

  const openEdit = (exp) => {
    setForm({ title: exp.title, amount: exp.amount, category: exp.category, notes: exp.notes || '', expense_date: exp.expense_date })
    setEditing(exp)
    setModal(true)
  }

  const handleSave = async () => {
    if (!form.title.trim() || !form.amount) return
    setSaving(true)
    try {
      if (editing) {
        await window.api.expense.update({ ...form, id: editing.id })
        showToast('Expense updated')
      } else {
        await window.api.expense.create(form)
        showToast('Expense added')
      }
      setModal(false)
      load()
    } finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this expense?')) return
    await window.api.expense.delete(id)
    load()
    showToast('Deleted', 'info')
  }

  const total = expenses.reduce((s, e) => s + parseFloat(e.amount || 0), 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, animation: 'fadeIn 200ms ease' }}>
      <div className="page-header">
        <div>
          <h1>Expenses</h1>
          <p>{expenses.length} entries · Total: ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd} id="btn-add-expense">➕ Add Expense</button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="form-input" type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ width: 150 }} id="exp-from" />
        <input className="form-input" type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={{ width: 150 }} id="exp-to" />
        <select className="form-input form-select" value={catFilter} onChange={e => setCatFilter(e.target.value)} style={{ width: 150 }} id="exp-cat-filter">
          <option value="">All Categories</option>
          {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>

      {/* Summary chips */}
      {expenses.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {CATEGORIES.filter(c => expenses.some(e => e.category === c.value)).map(cat => {
            const catTotal = expenses.filter(e => e.category === cat.value).reduce((s, e) => s + parseFloat(e.amount || 0), 0)
            return (
              <div key={cat.value} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '4px 12px', borderRadius: 999,
                background: `${cat.color}18`, border: `1px solid ${cat.color}40`,
                fontSize: '0.78rem', fontWeight: 600, color: cat.color,
              }}>
                {cat.label}: ₹{catTotal.toLocaleString('en-IN')}
              </div>
            )
          })}
        </div>
      )}

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><div className="spinner" style={{ width: 32, height: 32 }} /></div>
        ) : expenses.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">💸</div>
            <h3>No expenses recorded</h3>
            <p>Track your shop's expenses like rent, electricity, and purchases</p>
            <button className="btn btn-primary" onClick={openAdd}>Add Expense</button>
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr><th>Date</th><th>Title</th><th>Category</th><th style={{ textAlign: 'right' }}>Amount</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {expenses.map(exp => (
                  <tr key={exp.id}>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{exp.expense_date}</td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{exp.title}</div>
                      {exp.notes && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{exp.notes}</div>}
                    </td>
                    <td>
                      <span style={{
                        display: 'inline-flex', padding: '3px 10px', borderRadius: 999,
                        fontSize: '0.72rem', fontWeight: 600,
                        background: `${catColor(exp.category)}18`,
                        color: catColor(exp.category),
                      }}>{catLabel(exp.category)}</span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--danger)' }}>
                      ₹{Number(exp.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-icon-sm" onClick={() => openEdit(exp)} title="Edit" id={`edit-exp-${exp.id}`}>✏️</button>
                        <button className="btn btn-ghost btn-icon-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(exp.id)} title="Delete" id={`del-exp-${exp.id}`}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} style={{ fontWeight: 700, padding: '12px 16px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>Total</td>
                  <td style={{ textAlign: 'right', fontWeight: 800, fontSize: '1rem', color: 'var(--danger)', padding: '12px 16px' }}>
                    ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      <Modal open={modal} onClose={() => setModal(false)}>
        <div className="modal-header">
          <h3>{editing ? '✏️ Edit Expense' : '➕ Add Expense'}</h3>
          <button className="btn btn-ghost btn-icon-sm" onClick={() => setModal(false)}>✕</button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-input" placeholder="e.g. Monthly rent, Electricity bill" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} autoFocus id="exp-title" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Amount (₹) *</label>
              <input className="form-input" type="number" min="0" placeholder="0.00" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} id="exp-amount" />
            </div>
            <div className="form-group">
              <label className="form-label">Date</label>
              <input className="form-input" type="date" value={form.expense_date} onChange={e => setForm(f => ({ ...f, expense_date: e.target.value }))} id="exp-date" />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-input form-select" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} id="exp-cat">
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Notes (optional)</label>
            <input className="form-input" placeholder="Any notes..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} id="exp-notes" />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setModal(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !form.title.trim() || !form.amount} id="btn-save-expense">
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </Modal>

      {toast && <div className="toast-container"><div className={`toast toast-${toast.type}`}>{toast.msg}</div></div>}
    </div>
  )
}

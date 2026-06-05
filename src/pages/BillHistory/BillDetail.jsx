import React, { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { formatCurrency, formatDate, formatDateTime, amountInWords } from '@/utils/format'
import { useSettingsStore } from '@/store/settingsStore'
import InvoicePrintView from '@/components/Invoice/InvoicePrintView'

export default function BillDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { settings } = useSettingsStore()
  const [invoice, setInvoice] = useState(null)
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [showPayModal, setShowPayModal] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payMode, setPayMode] = useState('cash')
  const [toast, setToast] = useState(null)
  const printRef = useRef()

  const load = async () => {
    setLoading(true)
    const [inv, pays] = await Promise.all([
      window.api.invoice.get(parseInt(id)),
      window.api.invoice.getPayments(parseInt(id)),
    ])
    setInvoice(inv)
    setPayments(pays || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [id])

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type }); setTimeout(() => setToast(null), 2500)
  }

  const handlePrint = () => window.print()

  const handleAddPayment = async () => {
    const amt = parseFloat(payAmount)
    if (!amt || amt <= 0) return
    await window.api.invoice.addPayment({ invoice_id: parseInt(id), amount: amt, payment_mode: payMode })
    setShowPayModal(false)
    setPayAmount('')
    showToast('Payment recorded')
    load()
  }

  const handleDelete = async () => {
    if (!window.confirm('Delete this bill permanently?')) return
    await window.api.invoice.delete(parseInt(id))
    navigate('/bills')
  }

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
      <div className="spinner" style={{ width: 36, height: 36 }} />
    </div>
  )

  if (!invoice) return (
    <div className="empty-state">
      <div className="empty-state-icon">❓</div>
      <h3>Invoice not found</h3>
      <button className="btn btn-primary" onClick={() => navigate('/bills')}>Back to History</button>
    </div>
  )

  const isPending = invoice.payment_status === 'unpaid' || invoice.payment_status === 'partial'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 860, animation: 'fadeIn 200ms ease' }}>
      {/* Header */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate('/bills')} title="Back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <div>
            <h1 style={{ fontSize: '1.3rem' }}>{invoice.invoice_number}</h1>
            <p>{formatDateTime(invoice.created_at)}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {isPending && (
            <button className="btn btn-success" onClick={() => setShowPayModal(true)} id="btn-add-payment">
              💳 Add Payment
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => navigate(`/new-bill/${id}`)} id="btn-edit-bill">✏️ Edit</button>
          <button className="btn btn-primary" onClick={handlePrint} id="btn-print-bill">🖨️ Print</button>
          <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={handleDelete} id="btn-delete-bill">🗑</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 20 }}>
        {/* Invoice Detail Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Customer + Status */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.05em', marginBottom: 4 }}>Customer</div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{invoice.customer_name || 'Walk-in Customer'}</div>
                {invoice.customer_mobile && <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>📱 {invoice.customer_mobile}</div>}
              </div>
              <span className={`badge ${
                invoice.payment_status === 'paid' ? 'badge-success' :
                invoice.payment_status === 'partial' ? 'badge-warning' : 'badge-danger'
              }`} style={{ fontSize: '0.8rem', padding: '5px 14px' }}>
                {invoice.payment_status?.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Items */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)' }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Items</h3>
            </div>
            <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th style={{ textAlign: 'left' }}>Item</th>
                    <th>Qty</th>
                    <th style={{ textAlign: 'right' }}>Rate</th>
                    {invoice.items?.some(i => i.discount > 0) && <th style={{ textAlign: 'right' }}>Disc</th>}
                    <th style={{ textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items?.map((item, i) => (
                    <tr key={i}>
                      <td style={{ color: 'var(--text-muted)', width: 32 }}>{i + 1}</td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{item.item_name}</div>
                        {item.hsn_code && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>HSN: {item.hsn_code}</div>}
                      </td>
                      <td style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>{item.qty} {item.unit}</td>
                      <td style={{ textAlign: 'right' }}>₹{Number(item.rate).toFixed(2)}</td>
                      {invoice.items.some(i => i.discount > 0) && (
                        <td style={{ textAlign: 'right', color: 'var(--success)' }}>
                          {item.discount > 0 ? `−₹${Number(item.discount).toFixed(2)}` : '—'}
                        </td>
                      )}
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>₹{Number(item.total).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          {invoice.notes && (
            <div className="card-sm">
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase' }}>Notes</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{invoice.notes}</div>
            </div>
          )}
        </div>

        {/* Right: Summary + Payment history */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Totals */}
          <div className="card">
            <h3 style={{ marginBottom: 16, fontSize: '0.95rem' }}>Summary</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { label: 'Subtotal', value: `₹${Number(invoice.subtotal).toFixed(2)}` },
                invoice.discount_amount > 0 && { label: 'Discount', value: `−₹${Number(invoice.discount_amount).toFixed(2)}`, color: 'var(--success)' },
                invoice.gst_enabled && invoice.cgst_amount > 0 && { label: `CGST (${invoice.gst_rate / 2}%)`, value: `₹${Number(invoice.cgst_amount).toFixed(2)}`, small: true },
                invoice.gst_enabled && invoice.sgst_amount > 0 && { label: `SGST (${invoice.gst_rate / 2}%)`, value: `₹${Number(invoice.sgst_amount).toFixed(2)}`, small: true },
              ].filter(Boolean).map((row, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: row.small ? '0.8rem' : '0.875rem', color: row.color || (row.small ? 'var(--text-muted)' : 'var(--text-secondary)') }}>
                  <span>{row.label}</span><span>{row.value}</span>
                </div>
              ))}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.1rem' }}>
                <span>Grand Total</span>
                <span style={{ color: 'var(--primary)' }}>₹{Number(invoice.grand_total).toFixed(2)}</span>
              </div>
              {invoice.payment_status === 'partial' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--success)' }}>
                    <span>Paid</span><span>₹{Number(invoice.amount_paid).toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--warning)', fontWeight: 600 }}>
                    <span>Balance Due</span><span>₹{Number(invoice.amount_due).toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>
            <div style={{ marginTop: 12, fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
              {amountInWords(invoice.grand_total)}
            </div>
          </div>

          {/* Payment info */}
          <div className="card-sm">
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600, textTransform: 'uppercase' }}>Payment Info</div>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Mode: <strong style={{ color: 'var(--text-primary)' }}>{invoice.payment_mode?.toUpperCase()}</strong>
            </div>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              Bill type: <strong style={{ color: 'var(--text-primary)' }}>{invoice.bill_type}</strong>
            </div>
          </div>

          {/* Payment history */}
          {payments.length > 0 && (
            <div className="card-sm">
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 10, fontWeight: 600, textTransform: 'uppercase' }}>Payment History</div>
              {payments.map((p, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: i < payments.length - 1 ? '1px solid var(--border-light)' : 'none', fontSize: '0.82rem' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>₹{Number(p.amount).toFixed(2)}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{formatDateTime(p.paid_at)}</div>
                  </div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{p.payment_mode}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Payment Modal */}
      {showPayModal && (
        <div className="modal-overlay" onClick={() => setShowPayModal(false)}>
          <div className="modal" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Payment</h3>
              <button className="btn btn-ghost btn-icon-sm" onClick={() => setShowPayModal(false)}>✕</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>Amount Due: <strong style={{ color: 'var(--warning)' }}>₹{Number(invoice.amount_due).toFixed(2)}</strong></div>
              </div>
              <div className="form-group">
                <label className="form-label">Amount (₹)</label>
                <input className="form-input" type="number" min="1" max={invoice.amount_due} placeholder="0.00" value={payAmount} onChange={e => setPayAmount(e.target.value)} autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Payment Mode</label>
                <select className="form-input form-select" value={payMode} onChange={e => setPayMode(e.target.value)}>
                  <option value="cash">💵 Cash</option>
                  <option value="upi">📱 UPI</option>
                  <option value="card">💳 Card</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowPayModal(false)}>Cancel</button>
              <button className="btn btn-success" onClick={handleAddPayment} id="btn-confirm-payment">Record Payment</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="toast-container">
          <div className={`toast toast-${toast.type}`}>{toast.msg}</div>
        </div>
      )}

      {/* Hidden print area */}
      <div className="print-only">
        <InvoicePrintView ref={printRef} invoice={invoice} settings={settings} />
      </div>
    </div>
  )
}

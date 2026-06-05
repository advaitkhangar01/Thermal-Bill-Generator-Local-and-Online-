import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSettingsStore } from '@/store/settingsStore'
import { calculateBillTotals, calculateItemTotal, GST_RATES } from '@/utils/gst'
import { formatCurrency, todayStr } from '@/utils/format'
import InvoicePrintView from '@/components/Invoice/InvoicePrintView'
import CustomerSearch from './CustomerSearch'
import ItemRow from './ItemRow'
import './ItemRow.css'
import BillSummary from './BillSummary'
import './NewBill.css'

const DEFAULT_ITEM = { item_name: '', hsn_code: '', qty: 1, unit: 'pcs', rate: '', discount: 0, total: 0 }
const BILL_TYPES = ['Retail', 'Wholesale', 'Estimate']
const PAYMENT_MODES = [
  { value: 'cash',   label: 'Cash',  color: '#22C55E', icon: '💵' },
  { value: 'upi',    label: 'UPI',   color: '#8B5CF6', icon: '📱' },
  { value: 'card',   label: 'Card',  color: '#3B82F6', icon: '💳' },
  { value: 'credit', label: 'Credit',color: '#F59E0B', icon: '📋' },
]

export default function NewBill() {
  const navigate = useNavigate()
  const { id: editId } = useParams()
  const { settings } = useSettingsStore()

  // Bill metadata
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [customer, setCustomer] = useState({ name: '', mobile: '', id: null })
  const [billType, setBillType] = useState('Retail')
  const [billDate, setBillDate] = useState(todayStr())
  const [notes, setNotes] = useState('')
  const [hindiMode, setHindiMode] = useState(false)

  // Items
  const [items, setItems] = useState([{ ...DEFAULT_ITEM }])

  // GST
  const [gstEnabled, setGstEnabled] = useState(false)
  const [gstRate, setGstRate] = useState(settings?.default_gst_rate || 18)

  // Discount
  const [discountType, setDiscountType] = useState('flat')
  const [discountValue, setDiscountValue] = useState(0)

  // Payment
  const [paymentMode, setPaymentMode] = useState('cash')
  const [paymentStatus, setPaymentStatus] = useState('paid')
  const [amountPaid, setAmountPaid] = useState(0)

  // UI state
  const [saving, setSaving] = useState(false)
  const [showPrint, setShowPrint] = useState(false)
  const [savedInvoice, setSavedInvoice] = useState(null)
  const [toast, setToast] = useState(null)
  const [isDraft, setIsDraft] = useState(false)
  const printRef = useRef()

  // Computed totals
  const totals = calculateBillTotals({
    items,
    discountType,
    discountValue,
    gstEnabled,
    gstRate,
  })

  const amountDue = paymentStatus === 'partial'
    ? Math.max(0, totals.grandTotal - (parseFloat(amountPaid) || 0))
    : paymentStatus === 'unpaid' ? totals.grandTotal : 0

  // Load next invoice number on mount
  useEffect(() => {
    if (!editId) {
      window.api.invoice.getNextNumber().then(res => setInvoiceNumber(res.number))
    }
  }, [editId])

  // Load existing invoice for editing
  useEffect(() => {
    if (!editId) return
    window.api.invoice.get(parseInt(editId)).then(inv => {
      if (!inv) return
      setInvoiceNumber(inv.invoice_number)
      setCustomer({ name: inv.customer_name, mobile: inv.customer_mobile, id: inv.customer_id })
      setBillType(inv.bill_type || 'Retail')
      setNotes(inv.notes || '')
      setGstEnabled(inv.gst_enabled === 1)
      setGstRate(inv.gst_rate || 18)
      setDiscountType(inv.discount_type || 'flat')
      setDiscountValue(inv.discount_value || 0)
      setPaymentMode(inv.payment_mode || 'cash')
      setPaymentStatus(inv.payment_status || 'paid')
      setAmountPaid(inv.amount_paid || 0)
      setItems(inv.items?.length ? inv.items : [{ ...DEFAULT_ITEM }])
    })
  }, [editId])

  // Load last bill for "Duplicate" feature
  const handleDuplicateLast = async () => {
    const last = await window.api.invoice.getLast()
    if (!last) { showToast('No previous bill found', 'info'); return }
    setCustomer({ name: last.customer_name, mobile: last.customer_mobile, id: last.customer_id })
    setBillType(last.bill_type || 'Retail')
    setGstEnabled(last.gst_enabled === 1)
    setGstRate(last.gst_rate || 18)
    setDiscountType(last.discount_type || 'flat')
    setDiscountValue(last.discount_value || 0)
    setPaymentMode(last.payment_mode || 'cash')
    setItems(last.items?.length ? last.items.map(i => ({ ...i })) : [{ ...DEFAULT_ITEM }])
    showToast('Last bill duplicated', 'success')
  }

  // Item management
  const updateItem = useCallback((index, field, value) => {
    setItems(prev => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      // Recalculate total
      if (['qty', 'rate', 'discount'].includes(field)) {
        const item = next[index]
        next[index].total = calculateItemTotal(
          field === 'qty' ? value : item.qty,
          field === 'rate' ? value : item.rate,
          field === 'discount' ? value : item.discount
        )
      }
      return next
    })
  }, [])

  const addItem = useCallback(() => {
    setItems(prev => [...prev, { ...DEFAULT_ITEM }])
  }, [])

  const removeItem = useCallback((index) => {
    setItems(prev => prev.length === 1 ? [{ ...DEFAULT_ITEM }] : prev.filter((_, i) => i !== index))
  }, [])

  const handleItemEnterOnLast = useCallback(() => {
    addItem()
    // Focus will be handled by ItemRow
  }, [addItem])

  // Save
  const buildPayload = (status) => ({
    customer_id: customer.id || null,
    customer_name: customer.name || '',
    customer_mobile: customer.mobile || '',
    bill_type: billType.toLowerCase(),
    subtotal: totals.subtotal,
    discount_type: discountType,
    discount_value: parseFloat(discountValue) || 0,
    discount_amount: totals.discountAmount,
    gst_enabled: gstEnabled,
    gst_rate: gstEnabled ? parseFloat(gstRate) : 0,
    cgst_amount: gstEnabled ? totals.cgst : 0,
    sgst_amount: gstEnabled ? totals.sgst : 0,
    gst_amount: gstEnabled ? totals.gstAmount : 0,
    grand_total: totals.grandTotal,
    payment_mode: paymentMode,
    payment_status: paymentStatus,
    amount_paid: paymentStatus === 'paid' ? totals.grandTotal : parseFloat(amountPaid) || 0,
    amount_due: amountDue,
    notes,
    status,
    hindi_mode: hindiMode ? 1 : 0,
    items: items.filter(i => i.item_name.trim() && (parseFloat(i.rate) > 0 || parseFloat(i.total) > 0)),
  })

  const handleSave = async (andPrint = false, asDraft = false) => {
    const validItems = items.filter(i => i.item_name.trim())
    if (validItems.length === 0) { showToast('Add at least one item', 'error'); return }

    setSaving(true)
    try {
      const payload = buildPayload(asDraft ? 'draft' : 'active')
      let result
      if (editId) {
        result = await window.api.invoice.update({ ...payload, id: parseInt(editId) })
      } else {
        result = await window.api.invoice.create(payload)
      }

      if (result.success) {
        setSavedInvoice({ ...payload, invoice_number: result.invoice_number || invoiceNumber, id: result.id || editId })
        showToast(asDraft ? 'Draft saved' : 'Bill saved!', 'success')
        if (andPrint) {
          setTimeout(() => { setShowPrint(true); setTimeout(() => window.print(), 300) }, 300)
        } else {
          setTimeout(() => navigate('/bills'), 600)
        }
      }
    } catch (err) {
      showToast('Failed to save: ' + err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const showToast = (msg, type = 'info') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 2800)
  }

  const hasItems = items.some(i => i.item_name.trim() && parseFloat(i.rate) > 0)

  return (
    <div className={`new-bill-page${hindiMode ? ' hindi-mode' : ''}`}>
      {/* Header */}
      <div className="new-bill-header">
        <div>
          <h1 className="new-bill-title">
            {editId ? '✏️ Edit Bill' : '➕ New Bill'}
          </h1>
          <div className="invoice-number-chip">{invoiceNumber || 'Generating...'}</div>
        </div>
        <div className="new-bill-header-actions">
          {/* Hindi toggle */}
          <button
            className={`btn btn-ghost hindi-toggle${hindiMode ? ' active' : ''}`}
            onClick={() => setHindiMode(h => !h)}
            title="Toggle Hindi/English input mode"
            id="btn-hindi-toggle"
          >
            <span style={{ fontSize: '1rem' }}>अ</span>
            {hindiMode ? ' Hindi ON' : ' Hindi'}
          </button>
          {/* Duplicate last */}
          {!editId && (
            <button className="btn btn-secondary" onClick={handleDuplicateLast} id="btn-duplicate-last">
              📋 Duplicate Last
            </button>
          )}
        </div>
      </div>

      <div className="new-bill-body">
        {/* LEFT COLUMN — Customer + Items */}
        <div className="new-bill-left">
          {/* Customer Section */}
          <div className="card bill-section">
            <div className="bill-section-title">👤 Customer Details</div>
            <div className="grid-2" style={{ gap: '12px' }}>
              <CustomerSearch
                value={customer}
                onChange={setCustomer}
                hindiMode={hindiMode}
              />
              <div className="form-group">
                <label className="form-label">Mobile Number</label>
                <input
                  className="form-input"
                  type="tel"
                  placeholder="9876543210"
                  value={customer.mobile}
                  onChange={e => setCustomer(c => ({ ...c, mobile: e.target.value }))}
                  id="customer-mobile"
                  maxLength={15}
                />
              </div>
            </div>
            <div className="grid-2" style={{ gap: '12px', marginTop: '12px' }}>
              <div className="form-group">
                <label className="form-label">Bill Type</label>
                <select
                  className="form-input form-select"
                  value={billType}
                  onChange={e => setBillType(e.target.value)}
                  id="bill-type"
                >
                  {BILL_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Bill Date</label>
                <input
                  className="form-input"
                  type="date"
                  value={billDate}
                  onChange={e => setBillDate(e.target.value)}
                  id="bill-date"
                />
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="card bill-section items-section">
            <div className="bill-section-header">
              <div className="bill-section-title">🛒 Items</div>
              <button className="btn btn-secondary btn-sm" onClick={addItem} id="btn-add-item">
                + Add Row
              </button>
            </div>

            {/* Table header */}
            <div className="items-table-header">
              <span style={{ flex: '3 1 0' }}>Item Name</span>
              <span style={{ flex: '1 1 0', textAlign: 'center' }}>Qty</span>
              <span style={{ flex: '1 1 0', textAlign: 'center' }}>Unit</span>
              <span style={{ flex: '1.2 1 0', textAlign: 'right' }}>Rate (₹)</span>
              <span style={{ flex: '1 1 0', textAlign: 'right' }}>Disc (₹)</span>
              <span style={{ flex: '1.2 1 0', textAlign: 'right' }}>Total (₹)</span>
              <span style={{ width: '36px' }}></span>
            </div>

            {/* Item Rows */}
            <div className="items-list">
              {items.map((item, idx) => (
                <ItemRow
                  key={idx}
                  index={idx}
                  item={item}
                  isLast={idx === items.length - 1}
                  onUpdate={updateItem}
                  onRemove={removeItem}
                  onEnterOnLast={handleItemEnterOnLast}
                  hindiMode={hindiMode}
                />
              ))}
            </div>

            {/* Items subtotal inline */}
            {hasItems && (
              <div className="items-footer">
                <span className="text-muted text-sm">{items.filter(i => i.item_name.trim()).length} item(s)</span>
                <span className="font-semibold">{formatCurrency(totals.subtotal)}</span>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="card bill-section">
            <label className="form-label">📝 Notes (optional)</label>
            <textarea
              className="form-input"
              placeholder="Any notes for this bill..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              id="bill-notes"
              style={{ marginTop: '8px' }}
            />
          </div>
        </div>

        {/* RIGHT COLUMN — GST, Discount, Summary, Payment, Actions */}
        <div className="new-bill-right">
          {/* GST Toggle */}
          <div className="card bill-section">
            <div className="bill-section-title">🧾 Tax Settings</div>
            <div className="gst-toggle-row">
              <div>
                <div className="font-semibold" style={{ fontSize: '0.9rem' }}>GST</div>
                <div className="text-sm text-muted">Goods & Services Tax</div>
              </div>
              <label className="toggle-switch" id="toggle-gst">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={e => setGstEnabled(e.target.checked)}
                />
                <span className="toggle-slider" />
              </label>
            </div>
            {gstEnabled && (
              <div className="form-group" style={{ marginTop: '12px' }}>
                <label className="form-label">GST Rate</label>
                <div className="gst-rate-pills">
                  {GST_RATES.map(r => (
                    <button
                      key={r}
                      className={`gst-pill${gstRate == r ? ' active' : ''}`}
                      onClick={() => setGstRate(r)}
                      id={`gst-rate-${r}`}
                    >
                      {r}%
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Discount */}
          <div className="card bill-section">
            <div className="bill-section-title">🏷️ Discount</div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
              <button
                className={`btn btn-sm ${discountType === 'flat' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setDiscountType('flat')}
                id="disc-flat"
              >₹ Flat</button>
              <button
                className={`btn btn-sm ${discountType === 'percent' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setDiscountType('percent')}
                id="disc-percent"
              >% Percent</button>
            </div>
            <input
              className="form-input"
              type="number"
              min="0"
              placeholder={discountType === 'flat' ? '0.00' : '0'}
              value={discountValue || ''}
              onChange={e => setDiscountValue(e.target.value)}
              id="discount-value"
            />
          </div>

          {/* Bill Summary */}
          <BillSummary totals={totals} gstEnabled={gstEnabled} gstRate={gstRate} />

          {/* Payment */}
          <div className="card bill-section">
            <div className="bill-section-title">💰 Payment</div>

            <div className="payment-modes">
              {PAYMENT_MODES.map(m => (
                <button
                  key={m.value}
                  className={`payment-mode-btn${paymentMode === m.value ? ' active' : ''}`}
                  style={{ '--mode-color': m.color }}
                  onClick={() => setPaymentMode(m.value)}
                  id={`pay-mode-${m.value}`}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <div className="payment-status-row" style={{ marginTop: '12px' }}>
              {['paid', 'partial', 'unpaid'].map(s => (
                <label key={s} className={`status-radio${paymentStatus === s ? ' active' : ''}`}>
                  <input
                    type="radio"
                    name="payment_status"
                    value={s}
                    checked={paymentStatus === s}
                    onChange={() => setPaymentStatus(s)}
                  />
                  <span>{s === 'paid' ? '✅ Paid' : s === 'partial' ? '🔶 Partial' : '❌ Unpaid'}</span>
                </label>
              ))}
            </div>

            {paymentStatus === 'partial' && (
              <div className="form-group" style={{ marginTop: '12px' }}>
                <label className="form-label">Amount Paid (₹)</label>
                <input
                  className="form-input"
                  type="number"
                  min="0"
                  max={totals.grandTotal}
                  placeholder="0.00"
                  value={amountPaid || ''}
                  onChange={e => setAmountPaid(e.target.value)}
                  id="amount-paid"
                />
                {amountDue > 0 && (
                  <div className="text-sm" style={{ color: 'var(--warning)', marginTop: '6px' }}>
                    Due: {formatCurrency(amountDue)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="bill-actions">
            <button
              className="btn btn-secondary"
              onClick={() => handleSave(false, true)}
              disabled={saving}
              id="btn-save-draft"
            >
              💾 Save Draft
            </button>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => handleSave(true, false)}
              disabled={saving || !hasItems}
              id="btn-save-print"
              style={{ flex: 1 }}
            >
              {saving ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Saving...</> : '🖨️ Save & Print'}
            </button>
          </div>
          <button
            className="btn btn-secondary"
            style={{ width: '100%', marginTop: '8px' }}
            onClick={() => handleSave(false, false)}
            disabled={saving || !hasItems}
            id="btn-save-only"
          >
            ✅ Save Only
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="toast-container">
          <div className={`toast toast-${toast.type}`}>
            {toast.type === 'success' ? '✅' : toast.type === 'error' ? '❌' : 'ℹ️'}
            {toast.msg}
          </div>
        </div>
      )}

      {/* Print View */}
      {showPrint && savedInvoice && (
        <div className="print-only">
          <InvoicePrintView
            ref={printRef}
            invoice={savedInvoice}
            settings={settings}
          />
        </div>
      )}
    </div>
  )
}

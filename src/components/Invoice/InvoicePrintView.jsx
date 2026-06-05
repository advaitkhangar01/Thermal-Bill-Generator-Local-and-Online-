import React, { forwardRef } from 'react'
import { formatDate, amountInWords, formatCurrency } from '@/utils/format'
import './InvoicePrintView.css'

const InvoicePrintView = forwardRef(function InvoicePrintView({ invoice, settings }, ref) {
  if (!invoice || !settings) return null

  const isGST = invoice.gst_enabled
  const shopName = settings.shop_name || 'My Shop'
  const items = invoice.items || []

  return (
    <div ref={ref} className="invoice-print-root">
      {/* Shop Header */}
      <div className="inv-header">
        {settings.shop_logo && (
          <img src={settings.shop_logo} alt="Logo" className="inv-logo" />
        )}
        <div className="inv-shop-info">
          <div className="inv-shop-name">{shopName}</div>
          {settings.shop_address && <div className="inv-shop-detail">{settings.shop_address}</div>}
          {settings.shop_mobile && <div className="inv-shop-detail">📱 {settings.shop_mobile}</div>}
          {isGST && settings.shop_gstin && (
            <div className="inv-shop-detail inv-gstin">GSTIN: {settings.shop_gstin}</div>
          )}
        </div>
      </div>

      {/* Invoice type banner */}
      <div className="inv-type-banner">
        {isGST ? 'TAX INVOICE' : 'CASH MEMO'}
      </div>

      {/* Invoice Meta */}
      <div className="inv-meta-row">
        <div>
          <div className="inv-meta-label">Invoice No.</div>
          <div className="inv-meta-value">{invoice.invoice_number}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="inv-meta-label">Date</div>
          <div className="inv-meta-value">{formatDate(invoice.created_at || new Date())}</div>
        </div>
      </div>

      {/* Customer Info */}
      {(invoice.customer_name || invoice.customer_mobile) && (
        <div className="inv-customer">
          <div className="inv-meta-label">Bill To</div>
          <div className="inv-customer-name">{invoice.customer_name || 'Walk-in Customer'}</div>
          {invoice.customer_mobile && <div className="inv-meta-label">{invoice.customer_mobile}</div>}
        </div>
      )}

      <div className="inv-divider" />

      {/* Items Table */}
      <table className="inv-items-table">
        <thead>
          <tr>
            <th>#</th>
            <th style={{ textAlign: 'left' }}>Description</th>
            {isGST && <th>HSN</th>}
            <th>Qty</th>
            <th>Rate</th>
            {items.some(i => i.discount > 0) && <th>Disc</th>}
            <th style={{ textAlign: 'right' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td>{idx + 1}</td>
              <td>
                <div className="inv-item-name">{item.item_name}</div>
                {item.unit && item.unit !== 'pcs' && (
                  <div className="inv-item-unit">{item.unit}</div>
                )}
              </td>
              {isGST && <td className="inv-center">{item.hsn_code || '—'}</td>}
              <td className="inv-center">{item.qty}</td>
              <td className="inv-right">{Number(item.rate).toFixed(2)}</td>
              {items.some(i => i.discount > 0) && (
                <td className="inv-right">{item.discount > 0 ? Number(item.discount).toFixed(2) : '—'}</td>
              )}
              <td className="inv-right">{Number(item.total).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="inv-divider" />

      {/* Totals */}
      <div className="inv-totals">
        <div className="inv-total-row">
          <span>Subtotal</span>
          <span>{Number(invoice.subtotal || 0).toFixed(2)}</span>
        </div>
        {invoice.discount_amount > 0 && (
          <div className="inv-total-row">
            <span>Discount</span>
            <span>− {Number(invoice.discount_amount).toFixed(2)}</span>
          </div>
        )}
        {isGST && invoice.gst_amount > 0 && (
          <>
            <div className="inv-total-row inv-small">
              <span>CGST ({invoice.gst_rate / 2}%)</span>
              <span>{Number(invoice.cgst_amount || 0).toFixed(2)}</span>
            </div>
            <div className="inv-total-row inv-small">
              <span>SGST ({invoice.gst_rate / 2}%)</span>
              <span>{Number(invoice.sgst_amount || 0).toFixed(2)}</span>
            </div>
          </>
        )}
        <div className="inv-divider" />
        <div className="inv-total-row inv-grand-total">
          <span>Total</span>
          <span>₹ {Number(invoice.grand_total || 0).toFixed(2)}</span>
        </div>
      </div>

      {/* Amount in words */}
      <div className="inv-words">
        {amountInWords(invoice.grand_total)}
      </div>

      {/* Payment info */}
      <div className="inv-divider" />
      <div className="inv-payment">
        <span>Payment: <strong>{(invoice.payment_mode || 'Cash').toUpperCase()}</strong></span>
        <span style={{ float: 'right' }}>
          Status: <strong style={{ color: invoice.payment_status === 'paid' ? '#000' : '#c00' }}>
            {(invoice.payment_status || 'PAID').toUpperCase()}
          </strong>
        </span>
      </div>
      {invoice.payment_status === 'partial' && invoice.amount_due > 0 && (
        <div className="inv-payment">
          Balance Due: <strong>₹ {Number(invoice.amount_due).toFixed(2)}</strong>
        </div>
      )}

      {/* Notes */}
      {invoice.notes && (
        <>
          <div className="inv-divider" />
          <div className="inv-notes">{invoice.notes}</div>
        </>
      )}

      {/* Footer */}
      <div className="inv-divider" />
      {isGST && (
        <div className="inv-signature-row">
          <div className="inv-signature-box">
            <div className="inv-signature-line" />
            <div className="inv-meta-label">Authorised Signature</div>
          </div>
          <div className="inv-signature-box" style={{ textAlign: 'right' }}>
            <div className="inv-signature-line" />
            <div className="inv-meta-label">Customer Signature</div>
          </div>
        </div>
      )}
      <div className="inv-footer">
        {settings.footer_message || 'Thank you for your business!'}
      </div>
    </div>
  )
})

export default InvoicePrintView

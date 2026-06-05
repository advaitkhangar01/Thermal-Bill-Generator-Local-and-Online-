import React from 'react'
import { formatCurrency } from '@/utils/format'

export default function BillSummary({ totals, gstEnabled, gstRate }) {
  return (
    <div className="card bill-section bill-summary">
      <div className="bill-section-title">📊 Summary</div>

      <div className="summary-rows">
        <div className="summary-row">
          <span className="text-secondary">Subtotal</span>
          <span className="font-semibold">{formatCurrency(totals.subtotal)}</span>
        </div>

        {totals.discountAmount > 0 && (
          <div className="summary-row">
            <span className="text-secondary">Discount</span>
            <span style={{ color: 'var(--success)' }}>− {formatCurrency(totals.discountAmount)}</span>
          </div>
        )}

        {gstEnabled && totals.gstAmount > 0 && (
          <>
            <div className="summary-divider" />
            <div className="summary-row text-sm">
              <span className="text-muted">CGST ({gstRate / 2}%)</span>
              <span>{formatCurrency(totals.cgst)}</span>
            </div>
            <div className="summary-row text-sm">
              <span className="text-muted">SGST ({gstRate / 2}%)</span>
              <span>{formatCurrency(totals.sgst)}</span>
            </div>
          </>
        )}

        <div className="summary-divider" />

        <div className="summary-row grand-total-row">
          <span>Grand Total</span>
          <span className="grand-total-amount">{formatCurrency(totals.grandTotal)}</span>
        </div>
      </div>
    </div>
  )
}

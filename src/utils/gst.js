// GST calculation helpers

/**
 * Calculate GST amounts (split equally into CGST + SGST for intra-state)
 * @param {number} taxableAmount - Amount before GST
 * @param {number} gstRate - GST rate in % (e.g. 18)
 * @returns {{ cgst, sgst, total, gstAmount }}
 */
export function calculateGST(taxableAmount, gstRate) {
  const rate = parseFloat(gstRate) || 0
  const gstAmount = (taxableAmount * rate) / 100
  const halfGst = gstAmount / 2
  return {
    cgst: round2(halfGst),
    sgst: round2(halfGst),
    gstAmount: round2(gstAmount),
    total: round2(taxableAmount + gstAmount),
  }
}

/**
 * Calculate bill totals given items and options
 */
export function calculateBillTotals({ items = [], discountType, discountValue, gstEnabled, gstRate }) {
  // Item subtotal
  const rawSubtotal = items.reduce((sum, item) => {
    const qty = parseFloat(item.qty) || 0
    const rate = parseFloat(item.rate) || 0
    const disc = parseFloat(item.discount) || 0
    const lineTotal = qty * rate - disc
    return sum + Math.max(0, lineTotal)
  }, 0)

  // Discount on total
  let discountAmount = 0
  if (discountType === 'percent') {
    discountAmount = (rawSubtotal * (parseFloat(discountValue) || 0)) / 100
  } else {
    discountAmount = parseFloat(discountValue) || 0
  }
  discountAmount = Math.min(discountAmount, rawSubtotal)

  const subtotalAfterDiscount = rawSubtotal - discountAmount

  // GST
  let cgst = 0, sgst = 0, gstAmount = 0
  if (gstEnabled) {
    const gstCalc = calculateGST(subtotalAfterDiscount, gstRate)
    cgst = gstCalc.cgst
    sgst = gstCalc.sgst
    gstAmount = gstCalc.gstAmount
  }

  const grandTotal = round2(subtotalAfterDiscount + gstAmount)

  return {
    subtotal: round2(rawSubtotal),
    discountAmount: round2(discountAmount),
    subtotalAfterDiscount: round2(subtotalAfterDiscount),
    cgst,
    sgst,
    gstAmount,
    grandTotal,
  }
}

/**
 * Calculate individual item total
 */
export function calculateItemTotal(qty, rate, discount = 0) {
  const q = parseFloat(qty) || 0
  const r = parseFloat(rate) || 0
  const d = parseFloat(discount) || 0
  return round2(Math.max(0, q * r - d))
}

function round2(n) {
  return Math.round((parseFloat(n) || 0) * 100) / 100
}

export const GST_RATES = [0, 3, 5, 12, 18, 28]

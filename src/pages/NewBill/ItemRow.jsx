import React, { useRef, useEffect } from 'react'
import { calculateItemTotal } from '@/utils/gst'

const UNITS = ['pcs', 'kg', 'g', 'ltr', 'ml', 'box', 'set', 'doz', 'mtr', 'cm', 'inch', 'pair']

export default function ItemRow({ index, item, isLast, onUpdate, onRemove, onEnterOnLast, hindiMode }) {
  const nameRef = useRef()
  const qtyRef = useRef()
  const unitRef = useRef()
  const rateRef = useRef()
  const discRef = useRef()

  // Focus name field when a new row is added
  useEffect(() => {
    if (isLast && !item.item_name && index > 0) {
      nameRef.current?.focus()
    }
  }, [index])

  const handleKeyDown = (e, field) => {
    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
      if (field === 'discount' && isLast) {
        e.preventDefault()
        onEnterOnLast()
      }
    }
  }

  return (
    <div className="item-row">
      {/* Item Name */}
      <div style={{ flex: '3 1 0' }}>
        <input
          ref={nameRef}
          className="form-input item-input"
          type="text"
          placeholder={`Item ${index + 1}${hindiMode ? ' / वस्तु' : ''}`}
          value={item.item_name}
          onChange={e => onUpdate(index, 'item_name', e.target.value)}
          onKeyDown={e => e.key === 'Enter' && qtyRef.current?.focus()}
          id={`item-name-${index}`}
          autoComplete="off"
        />
      </div>

      {/* Qty */}
      <div style={{ flex: '1 1 0' }}>
        <input
          ref={qtyRef}
          className="form-input item-input text-center"
          type="number"
          min="0.01"
          step="any"
          placeholder="1"
          value={item.qty === 1 && !item._qtyTouched ? '' : item.qty}
          onChange={e => {
            onUpdate(index, '_qtyTouched', true)
            onUpdate(index, 'qty', e.target.value)
          }}
          onFocus={e => e.target.select()}
          onKeyDown={e => e.key === 'Enter' && unitRef.current?.focus()}
          id={`item-qty-${index}`}
        />
      </div>

      {/* Unit */}
      <div style={{ flex: '1 1 0' }}>
        <select
          ref={unitRef}
          className="form-input item-input form-select"
          value={item.unit}
          onChange={e => onUpdate(index, 'unit', e.target.value)}
          onKeyDown={e => e.key === 'Enter' && rateRef.current?.focus()}
          id={`item-unit-${index}`}
          style={{ paddingRight: '28px', fontSize: '0.8rem' }}
        >
          {UNITS.map(u => <option key={u}>{u}</option>)}
        </select>
      </div>

      {/* Rate */}
      <div style={{ flex: '1.2 1 0' }}>
        <input
          ref={rateRef}
          className="form-input item-input text-right"
          type="number"
          min="0"
          step="any"
          placeholder="0.00"
          value={item.rate || ''}
          onChange={e => onUpdate(index, 'rate', e.target.value)}
          onFocus={e => e.target.select()}
          onKeyDown={e => e.key === 'Enter' && discRef.current?.focus()}
          id={`item-rate-${index}`}
        />
      </div>

      {/* Discount */}
      <div style={{ flex: '1 1 0' }}>
        <input
          ref={discRef}
          className="form-input item-input text-right"
          type="number"
          min="0"
          step="any"
          placeholder="0"
          value={item.discount || ''}
          onChange={e => onUpdate(index, 'discount', e.target.value)}
          onFocus={e => e.target.select()}
          onKeyDown={e => handleKeyDown(e, 'discount')}
          id={`item-disc-${index}`}
        />
      </div>

      {/* Total (read-only) */}
      <div style={{ flex: '1.2 1 0', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
        <span className="item-total" id={`item-total-${index}`}>
          {item.total > 0 ? item.total.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '—'}
        </span>
      </div>

      {/* Remove */}
      <div style={{ width: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <button
          className="btn btn-ghost btn-icon-sm remove-item-btn"
          onClick={() => onRemove(index)}
          title="Remove item"
          id={`btn-remove-item-${index}`}
          tabIndex={-1}
        >
          ✕
        </button>
      </div>
    </div>
  )
}

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'

const STEPS = ['Shop Details', 'Branding', 'Preferences', 'Done']

export default function SetupWizard({ onComplete }) {
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    shop_name: '', shop_address: '', shop_mobile: '', shop_gstin: '',
    footer_message: 'Thank you for your business!',
    shop_logo: null,
    pin: '', pin_confirm: '',
    gst_enabled: 0,
  })
  const [errors, setErrors] = useState({})
  const { login } = useAuthStore()
  const { loadSettings } = useSettingsStore()

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const validateStep = () => {
    const errs = {}
    if (step === 0 && !form.shop_name.trim()) errs.shop_name = 'Shop name is required'
    if (step === 2 && form.pin && form.pin !== form.pin_confirm) errs.pin_confirm = 'PINs do not match'
    if (step === 2 && form.pin && (form.pin.length < 4 || form.pin.length > 6)) errs.pin = 'PIN must be 4–6 digits'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const next = () => {
    if (!validateStep()) return
    if (step < STEPS.length - 1) setStep(s => s + 1)
  }

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => set('shop_logo', ev.target.result)
    reader.readAsDataURL(file)
  }

  const finish = async () => {
    setSaving(true)
    try {
      await window.api.settings.update({
        shop_name: form.shop_name.trim(),
        shop_address: form.shop_address.trim(),
        shop_mobile: form.shop_mobile.trim(),
        shop_gstin: form.shop_gstin.trim(),
        shop_logo: form.shop_logo || null,
        footer_message: form.footer_message.trim(),
        pin_hash: form.pin || null,
        gst_enabled: form.gst_enabled,
        setup_complete: 1,
      })
      await loadSettings()
      login()
      onComplete()
    } catch (err) {
      alert('Setup failed: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  const inputStyle = {
    width: '100%', minHeight: 44, padding: '10px 16px',
    background: 'var(--bg-input)', border: '1.5px solid var(--border)',
    borderRadius: 10, color: 'var(--text-primary)', fontSize: '0.9rem',
    fontFamily: 'var(--font-base)', outline: 'none', transition: 'border 150ms',
    boxSizing: 'border-box',
  }

  return (
    <div style={{
      height: '100vh', width: '100vw',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
    }}>
      <div style={{ width: '100%', maxWidth: 520, padding: '0 20px' }}>
        {/* Brand */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14,
            background: 'var(--primary)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '1.5rem', fontWeight: 800,
            color: '#fff', margin: '0 auto 10px',
            boxShadow: '0 4px 20px rgba(255,107,53,0.4)',
          }}>B</div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>
            Welcome to Bill<span style={{ color: 'var(--primary)' }}>Book</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>
            Let's set up your shop in 2 minutes
          </p>
        </div>

        {/* Progress */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 24 }}>
          {STEPS.map((s, i) => (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{
                height: 4, borderRadius: 2,
                background: i <= step ? 'var(--primary)' : 'var(--border)',
                transition: 'background 300ms',
              }} />
              <span style={{ fontSize: '0.68rem', color: i === step ? 'var(--primary)' : 'var(--text-muted)', fontWeight: i === step ? 600 : 400 }}>
                {s}
              </span>
            </div>
          ))}
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--bg-surface)', border: '1px solid var(--border)',
          borderRadius: 16, padding: '28px 28px',
          animation: 'slideUp 200ms ease',
        }}>
          {/* Step 0 — Shop Details */}
          {step === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h2 style={{ marginBottom: 4 }}>🏪 Shop Details</h2>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
                  Shop Name *
                </label>
                <input
                  style={{ ...inputStyle, borderColor: errors.shop_name ? 'var(--danger)' : 'var(--border)' }}
                  placeholder="e.g. Krishna Traders, Riya Boutique"
                  value={form.shop_name}
                  onChange={e => set('shop_name', e.target.value)}
                  autoFocus
                  id="setup-shop-name"
                />
                {errors.shop_name && <p style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: 4 }}>{errors.shop_name}</p>}
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Address</label>
                <textarea
                  style={{ ...inputStyle, minHeight: 72, resize: 'none' }}
                  placeholder="Shop address..."
                  value={form.shop_address}
                  onChange={e => set('shop_address', e.target.value)}
                  id="setup-address"
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Mobile</label>
                  <input style={inputStyle} type="tel" placeholder="9876543210" value={form.shop_mobile} onChange={e => set('shop_mobile', e.target.value)} id="setup-mobile" />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>GSTIN (optional)</label>
                  <input style={inputStyle} placeholder="22AAAAA0000A1Z5" value={form.shop_gstin} onChange={e => set('shop_gstin', e.target.value.toUpperCase())} id="setup-gstin" />
                </div>
              </div>
            </div>
          )}

          {/* Step 1 — Branding */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h2 style={{ marginBottom: 4 }}>🎨 Branding</h2>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Shop Logo</label>
                <label style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  height: 120, border: '2px dashed var(--border)', borderRadius: 12,
                  cursor: 'pointer', transition: 'border 150ms', gap: 8,
                  background: form.shop_logo ? 'transparent' : 'var(--bg-input)',
                }}>
                  {form.shop_logo
                    ? <img src={form.shop_logo} alt="Logo" style={{ maxHeight: 100, maxWidth: '100%', objectFit: 'contain', borderRadius: 8 }} />
                    : <>
                        <span style={{ fontSize: '1.8rem' }}>📷</span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Click to upload logo</span>
                      </>
                  }
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} id="setup-logo" />
                </label>
                {form.shop_logo && (
                  <button style={{ marginTop: 6, fontSize: '0.75rem', color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer' }}
                    onClick={() => set('shop_logo', null)}>Remove logo</button>
                )}
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Invoice Footer Message</label>
                <input
                  style={inputStyle}
                  placeholder="Thank you for your business!"
                  value={form.footer_message}
                  onChange={e => set('footer_message', e.target.value)}
                  id="setup-footer"
                />
              </div>
            </div>
          )}

          {/* Step 2 — Preferences */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h2 style={{ marginBottom: 4 }}>⚙️ Preferences</h2>
              
              {/* PIN */}
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Set PIN (optional)</label>
                <input
                  style={{ ...inputStyle, borderColor: errors.pin ? 'var(--danger)' : 'var(--border)' }}
                  type="password"
                  inputMode="numeric"
                  placeholder="4–6 digit PIN (leave blank for no lock)"
                  value={form.pin}
                  onChange={e => set('pin', e.target.value.replace(/\D/g, '').slice(0, 6))}
                  id="setup-pin"
                />
                {errors.pin && <p style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: 4 }}>{errors.pin}</p>}
              </div>
              {form.pin && (
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Confirm PIN</label>
                  <input
                    style={{ ...inputStyle, borderColor: errors.pin_confirm ? 'var(--danger)' : 'var(--border)' }}
                    type="password"
                    inputMode="numeric"
                    placeholder="Re-enter PIN"
                    value={form.pin_confirm}
                    onChange={e => set('pin_confirm', e.target.value.replace(/\D/g, '').slice(0, 6))}
                    id="setup-pin-confirm"
                  />
                  {errors.pin_confirm && <p style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: 4 }}>{errors.pin_confirm}</p>}
                </div>
              )}

              {/* GST toggle */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-elevated)', padding: '14px 16px', borderRadius: 10 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Enable GST by default</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Can be toggled per bill anytime</div>
                </div>
                <label className="toggle-switch">
                  <input type="checkbox" checked={!!form.gst_enabled} onChange={e => set('gst_enabled', e.target.checked ? 1 : 0)} id="setup-gst" />
                  <span className="toggle-slider" />
                </label>
              </div>
            </div>
          )}

          {/* Step 3 — Done */}
          {step === 3 && (
            <div style={{ textAlign: 'center', padding: '12px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
              <div style={{ fontSize: '3rem' }}>🎉</div>
              <h2>You're all set!</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', maxWidth: 300, lineHeight: 1.6 }}>
                <strong style={{ color: 'var(--text-primary)' }}>{form.shop_name}</strong> is ready to go.
                Start billing your customers in seconds.
              </p>
              <div style={{
                background: 'var(--bg-elevated)', borderRadius: 10,
                padding: '12px 20px', fontSize: '0.85rem', color: 'var(--text-secondary)',
                border: '1px solid var(--border-light)',
              }}>
                Invoice format: <strong style={{ color: 'var(--primary)' }}>
                  {form.shop_name.split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 4)}/25-26/0001
                </strong>
              </div>
            </div>
          )}
        </div>

        {/* Navigation buttons */}
        <div style={{ display: 'flex', gap: 12, marginTop: 16, justifyContent: 'space-between' }}>
          {step > 0 && step < 3 ? (
            <button
              style={{ ...inputStyle, width: 'auto', minWidth: 90, background: 'var(--bg-elevated)', cursor: 'pointer', fontWeight: 600, color: 'var(--text-secondary)' }}
              onClick={() => setStep(s => s - 1)}
            >← Back</button>
          ) : <div />}

          {step < 3 ? (
            <button
              className="btn btn-primary"
              style={{ minWidth: 120 }}
              onClick={step === 2 ? () => { if (validateStep()) setStep(3) } : next}
              id="setup-next"
            >
              {step === 2 ? 'Finish Setup' : 'Continue →'}
            </button>
          ) : (
            <button
              className="btn btn-primary btn-lg"
              style={{ flex: 1, fontSize: '1rem' }}
              onClick={finish}
              disabled={saving}
              id="setup-start"
            >
              {saving ? 'Setting up...' : '🚀 Start Billing'}
            </button>
          )}
        </div>
      </div>

      <style>{`
        .toggle-switch { position: relative; display: inline-flex; cursor: pointer; width: 48px; height: 26px; }
        .toggle-switch input { opacity: 0; width: 0; height: 0; position: absolute; }
        .toggle-slider { position: absolute; inset: 0; background: var(--bg-elevated); border: 2px solid var(--border); border-radius: 13px; transition: all 150ms; }
        .toggle-slider::before { content: ''; position: absolute; width: 18px; height: 18px; left: 2px; top: 2px; background: var(--text-muted); border-radius: 50%; transition: transform 150ms, background 150ms; }
        .toggle-switch input:checked + .toggle-slider { background: var(--primary-light); border-color: var(--primary); }
        .toggle-switch input:checked + .toggle-slider::before { transform: translateX(22px); background: var(--primary); }
      `}</style>
    </div>
  )
}

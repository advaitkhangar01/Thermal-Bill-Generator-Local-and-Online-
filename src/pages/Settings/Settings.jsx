import React, { useState, useEffect } from 'react'
import { useSettingsStore } from '@/store/settingsStore'

const TABS = ['Shop Profile', 'Invoice', 'Printer', 'Backup']
const GST_RATES = [0, 3, 5, 12, 18, 28]
const THEMES = [
  { value: 'classic',  label: 'Classic',  desc: 'Clean & professional' },
  { value: 'modern',   label: 'Modern',   desc: 'Bold & contemporary' },
  { value: 'minimal',  label: 'Minimal',  desc: 'Simple & lightweight' },
  { value: 'bold',     label: 'Bold',     desc: 'High contrast' },
]

export default function Settings() {
  const [tab, setTab] = useState(0)
  const { settings, loadSettings } = useSettingsStore()
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [backupMsg, setBackupMsg] = useState('')
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (settings) setForm({ ...settings })
  }, [settings])

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type }); setTimeout(() => setToast(null), 2500)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await window.api.settings.update(form)
      await loadSettings()
      showToast('Settings saved successfully')
    } catch (err) {
      showToast('Save failed: ' + err.message, 'error')
    } finally { setSaving(false) }
  }

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => set('shop_logo', ev.target.result)
    reader.readAsDataURL(file)
  }

  const handleBackup = async () => {
    const res = await window.api.backup.export()
    if (res.success) showToast('Backup saved to: ' + res.filePath)
    else if (!res.canceled) showToast('Backup failed: ' + res.error, 'error')
  }

  const handleRestore = async () => {
    const res = await window.api.backup.import()
    if (!res.success && !res.canceled) showToast('Restore failed: ' + res.error, 'error')
  }

  const inputStyle = {
    width: '100%', minHeight: 44, padding: '10px 14px',
    background: 'var(--bg-input)', border: '1.5px solid var(--border)',
    borderRadius: 10, color: 'var(--text-primary)', fontSize: '0.9rem',
    fontFamily: 'var(--font-base)', outline: 'none', boxSizing: 'border-box',
  }

  const labelStyle = {
    fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)',
    textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: 6,
  }

  if (!settings) return <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}><div className="spinner" style={{ width: 32, height: 32 }} /></div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 680, animation: 'fadeIn 200ms ease' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h1>Settings</h1>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, background: 'var(--bg-elevated)', padding: 4, borderRadius: 12, width: 'fit-content' }}>
        {TABS.map((t, i) => (
          <button key={i} onClick={() => setTab(i)} style={{
            padding: '8px 18px', borderRadius: 9, border: 'none', cursor: 'pointer',
            fontWeight: 600, fontSize: '0.83rem', fontFamily: 'var(--font-base)',
            background: tab === i ? 'var(--bg-surface)' : 'transparent',
            color: tab === i ? 'var(--text-primary)' : 'var(--text-muted)',
            boxShadow: tab === i ? 'var(--shadow-sm)' : 'none',
            transition: 'all 150ms',
          }}>{t}</button>
        ))}
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Tab 0 — Shop Profile */}
        {tab === 0 && (
          <>
            <h3 style={{ marginBottom: 0 }}>🏪 Shop Profile</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Shop Name *</label>
                <input style={inputStyle} placeholder="Your shop name" value={form.shop_name || ''} onChange={e => set('shop_name', e.target.value)} id="set-shop-name" />
              </div>
              <div>
                <label style={labelStyle}>Mobile Number</label>
                <input style={inputStyle} type="tel" placeholder="9876543210" value={form.shop_mobile || ''} onChange={e => set('shop_mobile', e.target.value)} id="set-mobile" />
              </div>
              <div>
                <label style={labelStyle}>GSTIN (optional)</label>
                <input style={inputStyle} placeholder="22AAAAA0000A1Z5" value={form.shop_gstin || ''} onChange={e => set('shop_gstin', e.target.value.toUpperCase())} id="set-gstin" />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Address</label>
                <textarea style={{ ...inputStyle, minHeight: 72, resize: 'none' }} placeholder="Shop address..." value={form.shop_address || ''} onChange={e => set('shop_address', e.target.value)} id="set-address" />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Invoice Footer Message</label>
                <input style={inputStyle} placeholder="Thank you for your business!" value={form.footer_message || ''} onChange={e => set('footer_message', e.target.value)} id="set-footer" />
              </div>
            </div>

            {/* Logo */}
            <div>
              <label style={labelStyle}>Shop Logo</label>
              <label style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                height: 120, border: '2px dashed var(--border)', borderRadius: 12,
                cursor: 'pointer', gap: 8, background: 'var(--bg-input)',
              }}>
                {form.shop_logo
                  ? <img src={form.shop_logo} alt="Logo" style={{ maxHeight: 100, maxWidth: '100%', objectFit: 'contain', borderRadius: 8 }} />
                  : <>
                      <span style={{ fontSize: '1.8rem' }}>📷</span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Click to upload logo</span>
                    </>
                }
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} id="set-logo" />
              </label>
              {form.shop_logo && (
                <button style={{ marginTop: 6, fontSize: '0.75rem', color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer' }}
                  onClick={() => set('shop_logo', null)}>Remove logo</button>
              )}
            </div>
          </>
        )}

        {/* Tab 1 — Invoice */}
        {tab === 1 && (
          <>
            <h3 style={{ marginBottom: 0 }}>🧾 Invoice Settings</h3>

            {/* Invoice number preview */}
            <div style={{ background: 'var(--bg-elevated)', padding: '14px 18px', borderRadius: 10, border: '1px solid var(--border-light)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase' }}>Invoice Number Format</div>
              <div style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '1rem' }}>
                {(form.shop_name || 'SHOP').split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 4)}/{form.financial_year || '25-26'}/0001
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>Auto-generated from shop name · Resets each financial year</div>
            </div>

            {/* GST */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-elevated)', padding: '14px 16px', borderRadius: 10 }}>
              <div>
                <div style={{ fontWeight: 600 }}>Enable GST by Default</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Toggle per-bill anytime regardless</div>
              </div>
              <label className="toggle-switch" id="toggle-gst-default">
                <input type="checkbox" checked={!!form.gst_enabled} onChange={e => set('gst_enabled', e.target.checked ? 1 : 0)} />
                <span className="toggle-slider" />
              </label>
            </div>

            {form.gst_enabled ? (
              <div>
                <label style={labelStyle}>Default GST Rate</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {GST_RATES.map(r => (
                    <button key={r} onClick={() => set('default_gst_rate', r)} style={{
                      padding: '8px 18px', borderRadius: 999, fontSize: '0.85rem', fontWeight: 600,
                      border: `1.5px solid ${form.default_gst_rate == r ? 'var(--primary)' : 'var(--border)'}`,
                      background: form.default_gst_rate == r ? 'var(--primary)' : 'transparent',
                      color: form.default_gst_rate == r ? '#fff' : 'var(--text-secondary)',
                      cursor: 'pointer', fontFamily: 'var(--font-base)',
                    }}>{r}%</button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Theme */}
            <div>
              <label style={labelStyle}>Invoice Theme</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                {THEMES.map(t => (
                  <button key={t.value} onClick={() => set('invoice_theme', t.value)} style={{
                    padding: '12px 8px', borderRadius: 10, border: `1.5px solid ${form.invoice_theme === t.value ? 'var(--primary)' : 'var(--border)'}`,
                    background: form.invoice_theme === t.value ? 'var(--primary-light)' : 'var(--bg-elevated)',
                    cursor: 'pointer', textAlign: 'center',
                  }}>
                    <div style={{ fontWeight: 600, fontSize: '0.82rem', color: form.invoice_theme === t.value ? 'var(--primary)' : 'var(--text-primary)', marginBottom: 2 }}>{t.label}</div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* PIN change */}
            <div>
              <label style={labelStyle}>Change PIN</label>
              <input style={{ ...inputStyle, maxWidth: 200 }} type="password" inputMode="numeric" placeholder="New 4–6 digit PIN" maxLength={6}
                value={form.pin_hash || ''} onChange={e => set('pin_hash', e.target.value.replace(/\D/g, '').slice(0, 6))} id="set-pin" />
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>Leave blank to remove PIN lock</p>
            </div>
          </>
        )}

        {/* Tab 2 — Printer */}
        {tab === 2 && (
          <>
            <h3 style={{ marginBottom: 0 }}>🖨️ Printer Settings</h3>
            <div>
              <label style={labelStyle}>Printer Type</label>
              <div style={{ display: 'flex', gap: 10 }}>
                {[
                  { value: 'thermal_80', label: '🖨️ 80mm Thermal', desc: 'Default' },
                  { value: 'a4', label: '📄 A4 Printer', desc: 'Standard' },
                ].map(p => (
                  <button key={p.value} onClick={() => set('printer_type', p.value)} style={{
                    flex: 1, padding: '14px 12px', borderRadius: 12,
                    border: `1.5px solid ${form.printer_type === p.value ? 'var(--primary)' : 'var(--border)'}`,
                    background: form.printer_type === p.value ? 'var(--primary-light)' : 'var(--bg-elevated)',
                    cursor: 'pointer', textAlign: 'center',
                  }}>
                    <div style={{ fontWeight: 600, color: form.printer_type === p.value ? 'var(--primary)' : 'var(--text-primary)', marginBottom: 2 }}>{p.label}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={labelStyle}>Number of Copies</label>
              <input style={{ ...inputStyle, maxWidth: 120 }} type="number" min="1" max="5" value={form.copies || 1} onChange={e => set('copies', parseInt(e.target.value) || 1)} id="set-copies" />
            </div>
          </>
        )}

        {/* Tab 3 — Backup */}
        {tab === 3 && (
          <>
            <h3 style={{ marginBottom: 0 }}>💾 Backup & Restore</h3>
            <div style={{ background: 'var(--bg-elevated)', borderRadius: 12, padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
                Export a complete backup of all your bills, customers, and settings.
                Store it on a pendrive or another folder for safety.
              </p>
              <button className="btn btn-primary" onClick={handleBackup} style={{ alignSelf: 'flex-start' }} id="btn-backup">
                📤 Export Backup
              </button>
            </div>

            <div style={{ background: 'var(--danger-light)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 12, padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <h4 style={{ color: 'var(--danger)', marginBottom: 4 }}>⚠️ Restore from Backup</h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>
                  This will <strong>replace all current data</strong> with the backup file. This cannot be undone.
                </p>
              </div>
              <button className="btn btn-danger" onClick={handleRestore} style={{ alignSelf: 'flex-start' }} id="btn-restore">
                📥 Restore Backup
              </button>
            </div>
          </>
        )}

        {/* Save button (not for backup tab) */}
        {tab !== 3 && (
          <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 16 }}>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving} id="btn-save-settings">
              {saving ? 'Saving...' : '✅ Save Settings'}
            </button>
          </div>
        )}
      </div>

      {toast && <div className="toast-container"><div className={`toast toast-${toast.type}`}>{toast.msg}</div></div>}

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

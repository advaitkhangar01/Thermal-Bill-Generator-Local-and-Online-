import React, { useState, useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useNavigate } from 'react-router-dom'

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, 'del']

export default function Login() {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const [remember, setRemember] = useState(true)
  const { login, checkSession } = useAuthStore()
  const { loadSettings } = useSettingsStore()
  const navigate = useNavigate()

  useEffect(() => {
    // Try to restore session
    if (checkSession()) { navigate('/dashboard', { replace: true }); return }

    // Check if PIN is set
    window.api.settings.get().then(s => {
      if (!s?.pin_hash) {
        // No PIN set — auto login
        login()
        navigate('/dashboard', { replace: true })
      }
    })
  }, [])

  const handleDigit = (d) => {
    if (d === 'del') {
      setPin(p => p.slice(0, -1))
      setError('')
      return
    }
    if (pin.length >= 6) return
    const next = pin + String(d)
    setPin(next)

    if (next.length >= 4) {
      // Try to verify after short delay
      setTimeout(() => verifyPin(next), 80)
    }
  }

  const verifyPin = async (p) => {
    const settings = await window.api.settings.get()
    const stored = settings?.pin_hash || ''
    if (!stored || p === stored) {
      login()
      if (remember) {
        // Already handled by authStore sessionDate
      }
      await loadSettings()
      navigate('/dashboard', { replace: true })
    } else if (p.length >= 4) {
      setShake(true)
      setError('Wrong PIN. Try again.')
      setPin('')
      setTimeout(() => setShake(false), 600)
    }
  }

  return (
    <div style={{
      height: '100vh', width: '100vw',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
    }}>
      <div style={{
        width: 340,
        animation: shake ? 'shakeX 0.5s ease' : 'slideUp 300ms ease',
      }}>
        {/* Brand */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 16,
            background: 'var(--primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.6rem', fontWeight: 800, color: '#fff',
            margin: '0 auto 12px',
            boxShadow: '0 4px 20px rgba(255,107,53,0.4)',
          }}>B</div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: 4 }}>
            Bill<span style={{ color: 'var(--primary)' }}>Book</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Offline Billing System</p>
        </div>

        {/* PIN dots */}
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: '28px 24px',
        }}>
          <p style={{
            textAlign: 'center', marginBottom: 20,
            fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500,
          }}>Enter PIN to continue</p>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginBottom: error ? 8 : 24 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} style={{
                width: 14, height: 14, borderRadius: '50%',
                background: pin.length > i ? 'var(--primary)' : 'var(--border)',
                transition: 'background 150ms ease',
                boxShadow: pin.length > i ? '0 0 8px rgba(255,107,53,0.5)' : 'none',
              }} />
            ))}
          </div>

          {error && (
            <p style={{
              textAlign: 'center', color: 'var(--danger)',
              fontSize: '0.78rem', marginBottom: 16,
            }}>{error}</p>
          )}

          {/* Numpad */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {DIGITS.map((d, i) => {
              if (d === null) return <div key={i} />
              return (
                <button
                  key={i}
                  onClick={() => handleDigit(d)}
                  style={{
                    height: 56, borderRadius: 12,
                    background: d === 'del' ? 'var(--bg-elevated)' : 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    color: d === 'del' ? 'var(--danger)' : 'var(--text-primary)',
                    fontSize: d === 'del' ? '1.2rem' : '1.25rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 120ms ease',
                    fontFamily: 'var(--font-base)',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.borderColor = 'var(--border-focus)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg-elevated)'; e.currentTarget.style.borderColor = 'var(--border)' }}
                  id={`pin-btn-${d}`}
                >
                  {d === 'del' ? '⌫' : d}
                </button>
              )
            })}
          </div>

          {/* Remember */}
          <label style={{
            display: 'flex', alignItems: 'center', gap: 8,
            marginTop: 16, cursor: 'pointer',
            fontSize: '0.8rem', color: 'var(--text-muted)',
            justifyContent: 'center',
          }}>
            <input
              type="checkbox"
              checked={remember}
              onChange={e => setRemember(e.target.checked)}
              style={{ accentColor: 'var(--primary)', width: 14, height: 14 }}
            />
            Remember me for today
          </label>
        </div>
      </div>

      <style>{`
        @keyframes shakeX {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-10px); }
          40% { transform: translateX(10px); }
          60% { transform: translateX(-8px); }
          80% { transform: translateX(8px); }
        }
      `}</style>
    </div>
  )
}

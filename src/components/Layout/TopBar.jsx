import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSettingsStore } from '@/store/settingsStore'
import { formatDate, todayStr } from '@/utils/format'

const PAGE_TITLES = {
  '/dashboard':  { title: 'Dashboard',     subtitle: 'Overview of your business' },
  '/new-bill':   { title: 'New Bill',      subtitle: 'Create a new invoice' },
  '/bills':      { title: 'Bill History',  subtitle: 'All your invoices' },
  '/customers':  { title: 'Customers',     subtitle: 'Manage your customers' },
  '/expenses':   { title: 'Expenses',      subtitle: 'Track your business expenses' },
  '/settings':   { title: 'Settings',      subtitle: 'App & shop configuration' },
}

export default function TopBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const shopName = useSettingsStore(s => s.getSetting('shop_name', 'BillBook'))
  
  const [theme, setTheme] = useState(() => localStorage.getItem('app_theme') || 'light')

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    localStorage.setItem('app_theme', next)
    document.documentElement.setAttribute('data-theme', next)
  }

  // Match current path (also handle /bills/:id, /new-bill/:id)
  const pathKey = Object.keys(PAGE_TITLES).find(k =>
    location.pathname === k || location.pathname.startsWith(k + '/')
  ) || '/dashboard'
  const { title, subtitle } = PAGE_TITLES[pathKey]

  const todayFormatted = formatDate(todayStr())

  return (
    <header style={{
      height: 'var(--topbar-height)',
      background: 'var(--bg-surface)',
      borderBottom: '1px solid var(--border-light)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 var(--space-6)',
      flexShrink: 0,
      gap: 'var(--space-4)',
    }}>
      {/* Left: Page title */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <h2 style={{
          fontSize: '1rem',
          fontWeight: 700,
          color: 'var(--text-primary)',
          margin: 0,
          lineHeight: 1.2,
        }}>{title}</h2>
        <p style={{
          fontSize: '0.72rem',
          color: 'var(--text-muted)',
          margin: 0,
          lineHeight: 1,
        }}>{subtitle}</p>
      </div>

      {/* Center: Shop name */}
      <div style={{
        flex: 1,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        <span style={{
          fontSize: '0.8rem',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          background: 'var(--bg-elevated)',
          padding: '4px 14px',
          borderRadius: 'var(--radius-full)',
          border: '1px solid var(--border-light)',
          maxWidth: 240,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          🏪 {shopName}
        </span>
      </div>

      {/* Right: Date + Theme Toggle + New Bill button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            color: 'var(--text-secondary)',
            width: 36,
            height: 36,
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all var(--transition)',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.color = 'var(--primary)'
            e.currentTarget.style.borderColor = 'var(--primary)'
            e.currentTarget.style.background = 'var(--bg-hover)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color = 'var(--text-secondary)'
            e.currentTarget.style.borderColor = 'var(--border)'
            e.currentTarget.style.background = 'var(--bg-elevated)'
          }}
          id="btn-theme-toggle"
        >
          {theme === 'dark' ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: 'var(--text-muted)',
          fontSize: '0.78rem',
          fontWeight: 500,
          whiteSpace: 'nowrap',
        }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          {todayFormatted}
        </div>

        {location.pathname !== '/new-bill' && (
          <button
            className="btn btn-primary"
            onClick={() => navigate('/new-bill')}
            style={{ minHeight: 36, padding: '7px 16px', fontSize: '0.8rem', borderRadius: 8 }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"/>
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            New Bill
          </button>
        )}
      </div>
    </header>
  )
}

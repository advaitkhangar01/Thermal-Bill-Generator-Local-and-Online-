import { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

const NAV_ITEMS = [
  { icon: '📊', label: 'Dashboard',   path: '/dashboard' },
  { icon: '➕', label: 'New Bill',    path: '/new-bill',  highlight: true },
  { icon: '📄', label: 'Bill History', path: '/bills' },
  { icon: '👥', label: 'Customers',   path: '/customers' },
  { icon: '💰', label: 'Expenses',    path: '/expenses' },
  { icon: '⚙️', label: 'Settings',   path: '/settings' },
]

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar_collapsed') === 'true' }
    catch { return false }
  })
  const logout = useAuthStore(s => s.logout)
  const navigate = useNavigate()

  const toggle = () => {
    setCollapsed(prev => {
      const next = !prev
      try { localStorage.setItem('sidebar_collapsed', String(next)) } catch {}
      return next
    })
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const w = collapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)'

  return (
    <aside style={{
      width: w,
      minWidth: w,
      maxWidth: w,
      height: '100vh',
      background: 'var(--bg-sidebar)',
      borderRight: '1px solid var(--border-light)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'width 250ms ease, min-width 250ms ease, max-width 250ms ease',
      overflow: 'hidden',
      flexShrink: 0,
      zIndex: 100,
    }}>

      {/* Brand */}
      <div style={{
        height: 'var(--topbar-height)',
        display: 'flex',
        alignItems: 'center',
        padding: collapsed ? '0 12px' : '0 20px',
        borderBottom: '1px solid var(--border-light)',
        gap: 10,
        flexShrink: 0,
        overflow: 'hidden',
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'var(--primary)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
          fontSize: '1rem',
          fontWeight: 800,
          color: '#fff',
          boxShadow: '0 2px 8px rgba(255,107,53,0.4)',
        }}>B</div>
        {!collapsed && (
          <span style={{
            fontWeight: 800,
            fontSize: '1.1rem',
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
            whiteSpace: 'nowrap',
          }}>
            Bill<span style={{ color: 'var(--primary)' }}>Book</span>
          </span>
        )}
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto', overflowX: 'hidden' }}>
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: collapsed ? '10px 12px' : '10px 14px',
              borderRadius: 10,
              textDecoration: 'none',
              transition: 'all 150ms ease',
              whiteSpace: 'nowrap',
              minHeight: 44,
              position: 'relative',
              overflow: 'hidden',
              background: isActive
                ? 'var(--primary-light)'
                : item.highlight
                  ? 'rgba(255,107,53,0.08)'
                  : 'transparent',
              color: isActive
                ? 'var(--primary)'
                : item.highlight
                  ? 'var(--primary)'
                  : 'var(--text-secondary)',
              border: isActive
                ? '1px solid rgba(255,107,53,0.3)'
                : item.highlight
                  ? '1px solid rgba(255,107,53,0.2)'
                  : '1px solid transparent',
            })}
          >
            {({ isActive }) => (
              <>
                <span style={{ fontSize: '1.1rem', flexShrink: 0, lineHeight: 1 }}>
                  {item.icon}
                </span>
                {!collapsed && (
                  <span style={{
                    fontSize: '0.875rem',
                    fontWeight: isActive ? 700 : item.highlight ? 600 : 500,
                  }}>
                    {item.label}
                  </span>
                )}
                {isActive && !collapsed && (
                  <div style={{
                    position: 'absolute', right: 12,
                    width: 6, height: 6, borderRadius: '50%',
                    background: 'var(--primary)',
                  }} />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom: Logout + Toggle */}
      <div style={{ padding: '8px', borderTop: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {/* Logout */}
        <button
          onClick={handleLogout}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: collapsed ? '10px 12px' : '10px 14px',
            borderRadius: 10,
            background: 'transparent',
            border: '1px solid transparent',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            transition: 'all 150ms ease',
            fontSize: '0.875rem',
            fontWeight: 500,
            width: '100%',
            minHeight: 44,
            whiteSpace: 'nowrap',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'var(--danger-light)'
            e.currentTarget.style.color = 'var(--danger)'
            e.currentTarget.style.borderColor = 'rgba(239,68,68,0.2)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent'
            e.currentTarget.style.color = 'var(--text-muted)'
            e.currentTarget.style.borderColor = 'transparent'
          }}
          title="Logout"
        >
          <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>🔒</span>
          {!collapsed && <span>Logout</span>}
        </button>

        {/* Collapse toggle */}
        <button
          onClick={toggle}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: 12,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'transparent',
            border: '1px solid var(--border-light)',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            transition: 'all 150ms ease',
            fontSize: '0.875rem',
            width: '100%',
            minHeight: 44,
            whiteSpace: 'nowrap',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-elevated)'; e.currentTarget.style.color = 'var(--text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 250ms ease', flexShrink: 0 }}>
            <polyline points="15 18 9 12 15 6" />
          </svg>
          {!collapsed && <span style={{ fontSize: '0.8rem' }}>Collapse</span>}
        </button>
      </div>
    </aside>
  )
}

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatCurrency, formatDateTime } from '@/utils/format'

function StatCard({ icon, label, value, sub, iconBg, iconColor }) {
  return (
    <div className="stat-card" style={{ cursor: 'default' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="stat-label">{label}</span>
        <div className="stat-icon" style={{ background: iconBg, color: iconColor }}>
          {icon}
        </div>
      </div>
      <div className="stat-value" style={{ fontSize: '1.6rem' }}>{value}</div>
      {sub && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{sub}</div>}
    </div>
  )
}

function StatusBadge({ status }) {
  const map = {
    paid:    { cls: 'badge-success', label: 'Paid' },
    unpaid:  { cls: 'badge-danger',  label: 'Unpaid' },
    partial: { cls: 'badge-warning', label: 'Partial' },
  }
  const { cls, label } = map[status?.toLowerCase()] || { cls: 'badge-muted', label: status || '—' }
  return <span className={`badge ${cls}`}>{label}</span>
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [daily, setDaily] = useState(null)
  const [monthly, setMonthly] = useState(null)
  const [recentBills, setRecentBills] = useState([])
  const [pendingCustomers, setPendingCustomers] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    async function load() {
      try {
        const [d, m, bills, customers] = await Promise.all([
          window.api.report.daily().catch(() => ({})),
          window.api.report.monthly().catch(() => ({})),
          window.api.invoice.list({ limit: 10 }).catch(() => []),
          window.api.customer.getOutstanding().catch(() => []),
        ])
        setDaily(d)
        setMonthly(m)
        setRecentBills(Array.isArray(bills) ? bills : [])
        setPendingCustomers(Array.isArray(customers) ? customers.slice(0, 5) : [])
      } catch (err) {
        console.error('Dashboard load error:', err)
        setError('Failed to load dashboard data')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 400, gap: 16 }}>
        <div className="spinner" style={{ width: 36, height: 36 }} />
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading dashboard...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">⚠️</div>
        <h3>Something went wrong</h3>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>Retry</button>
      </div>
    )
  }

  const todaySales    = parseFloat(daily?.summary?.total_revenue || daily?.summary?.cash_collected || 0)
  const pendingAmt    = parseFloat(daily?.summary?.pending_amount || 0)
  const monthRevenue  = parseFloat(monthly?.summary?.total_revenue || 0)
  const billsToday    = parseInt(daily?.summary?.total_bills || 0, 10)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)', animation: 'fadeIn 200ms ease' }}>

      {/* Stat Cards */}
      <div className="grid-4">
        <StatCard
          icon="💵"
          label="Today's Sales"
          value={formatCurrency(todaySales)}
          sub="Collected today"
          iconBg="rgba(34,197,94,0.15)"
          iconColor="var(--success)"
        />
        <StatCard
          icon="⏳"
          label="Pending Amount"
          value={formatCurrency(pendingAmt)}
          sub="Outstanding dues"
          iconBg="rgba(245,158,11,0.15)"
          iconColor="var(--warning)"
        />
        <StatCard
          icon="📈"
          label="Monthly Revenue"
          value={formatCurrency(monthRevenue)}
          sub="This month"
          iconBg="rgba(59,130,246,0.15)"
          iconColor="var(--info)"
        />
        <StatCard
          icon="🧾"
          label="Bills Today"
          value={billsToday}
          sub="Invoices created"
          iconBg="var(--primary-light)"
          iconColor="var(--primary)"
        />
      </div>

      {/* Quick Action */}
      <div className="card" style={{
        background: 'linear-gradient(135deg, rgba(255,107,53,0.12) 0%, rgba(255,107,53,0.04) 100%)',
        border: '1px solid rgba(255,107,53,0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '20px 28px',
      }}>
        <div>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: 4 }}>Ready to bill?</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
            Create a new invoice in seconds
          </p>
        </div>
        <button
          className="btn btn-primary btn-lg"
          onClick={() => navigate('/new-bill')}
          style={{ gap: 10, fontSize: '1rem', fontWeight: 700 }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Create New Bill
        </button>
      </div>

      {/* Recent Bills + Pending side by side */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 'var(--space-5)' }}>

        {/* Recent Bills Table */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between'
          }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>Recent Bills</h3>
            <button
              className="btn btn-ghost"
              style={{ fontSize: '0.75rem', minHeight: 32, padding: '6px 12px' }}
              onClick={() => navigate('/bills')}
            >
              View all →
            </button>
          </div>

          {recentBills.length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 20px' }}>
              <div className="empty-state-icon" style={{ width: 48, height: 48, fontSize: '1.3rem' }}>🧾</div>
              <h3 style={{ fontSize: '0.95rem' }}>No bills yet</h3>
              <p style={{ fontSize: '0.8rem' }}>Create your first bill to see it here</p>
            </div>
          ) : (
            <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBills.map(bill => (
                    <tr
                      key={bill.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/bills/${bill.id}`)}
                    >
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                          {bill.invoice_no || bill.invoiceNo || `#${bill.id}`}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{bill.customer_name || bill.customerName || 'Walk-in'}</div>
                        {(bill.customer_mobile || bill.customerMobile) && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {bill.customer_mobile || bill.customerMobile}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="currency" style={{ fontWeight: 700 }}>
                          {(parseFloat(bill.grand_total || bill.grandTotal || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td><StatusBadge status={bill.payment_status || bill.paymentStatus} /></td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        {formatDateTime(bill.created_at || bill.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pending Payments */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', alignSelf: 'start' }}>
          <div style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>
              Pending Payments
            </h3>
            {pendingCustomers.length > 0 && (
              <span className="badge badge-warning">{pendingCustomers.length}</span>
            )}
          </div>

          {pendingCustomers.length === 0 ? (
            <div className="empty-state" style={{ padding: '32px 16px' }}>
              <div className="empty-state-icon" style={{ width: 44, height: 44, fontSize: '1.2rem' }}>✅</div>
              <h3 style={{ fontSize: '0.875rem' }}>All clear!</h3>
              <p style={{ fontSize: '0.78rem' }}>No pending payments</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {pendingCustomers.map((c, i) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 20px',
                    borderBottom: i < pendingCustomers.length - 1 ? '1px solid var(--border-light)' : 'none',
                    cursor: 'pointer',
                    transition: 'background 150ms',
                  }}
                  onClick={() => navigate('/customers')}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{c.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{c.mobile || '—'}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: 'var(--danger)', fontSize: '0.9rem' }}>
                      ₹{parseFloat(c.outstanding || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>due</div>
                  </div>
                </div>
              ))}
              <div style={{ padding: '10px 20px', borderTop: '1px solid var(--border-light)' }}>
                <button
                  className="btn btn-ghost"
                  style={{ width: '100%', fontSize: '0.78rem', minHeight: 34 }}
                  onClick={() => navigate('/customers')}
                >
                  Manage customers →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

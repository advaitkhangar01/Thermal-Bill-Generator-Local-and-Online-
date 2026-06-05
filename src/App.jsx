import React, { useEffect, useState } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { initializeDatabase, dbService } from '@/services/dbAdapter'

import AppLayout from '@/components/Layout/AppLayout'
import SetupWizard from '@/pages/Setup/SetupWizard'
import Login from '@/pages/Login/Login'
import Dashboard from '@/pages/Dashboard/Dashboard'
import NewBill from '@/pages/NewBill/NewBill'
import BillHistory from '@/pages/BillHistory/BillHistory'
import BillDetail from '@/pages/BillHistory/BillDetail'
import Customers from '@/pages/Customers/Customers'
import Expenses from '@/pages/Expenses/Expenses'
import Settings from '@/pages/Settings/Settings'

function ProtectedRoute({ children }) {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  const [loading, setLoading] = useState(true)
  const [setupComplete, setSetupComplete] = useState(false)
  const { loadSettings } = useSettingsStore()
  const { isAuthenticated, noPinRequired } = useAuthStore()

  useEffect(() => {
    async function init() {
      try {
        // Step 1: Initialize DB (Electron or mobile sql.js)
        await initializeDatabase()

        // Step 2: Read setup completion status via adapter
        const result = await dbService.settings.isSetupComplete()
        setSetupComplete(result.complete)
        if (result.complete) await loadSettings()
      } catch (err) {
        console.error('Init error:', err)
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [])

  if (loading) {
    return (
      <div style={{
        height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--bg-base)', flexDirection: 'column', gap: '16px'
      }}>
        <div style={{ fontSize: '2rem' }}>📋</div>
        <div className="spinner" style={{ width: 32, height: 32 }} />
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading BillBook...</p>
      </div>
    )
  }

  if (!setupComplete) {
    return (
      <HashRouter>
        <Routes>
          <Route path="*" element={<SetupWizard onComplete={() => setSetupComplete(true)} />} />
        </Routes>
      </HashRouter>
    )
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="new-bill" element={<NewBill />} />
          <Route path="new-bill/:id" element={<NewBill />} />
          <Route path="bills" element={<BillHistory />} />
          <Route path="bills/:id" element={<BillDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </HashRouter>
  )
}

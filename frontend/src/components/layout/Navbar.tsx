import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../../context/auth-context'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

export function Navbar() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const links = !user
    ? [{ to: '/services', label: 'Services' }]
    : isAdmin
      ? [
          { to: '/admin', label: 'Dashboard', end: true },
          { to: '/admin/services', label: 'Services' },
          { to: '/admin/bookings', label: 'Bookings' },
        ]
      : [
          { to: '/dashboard', label: 'Dashboard' },
          { to: '/services', label: 'Services' },
          { to: '/my-bookings', label: 'My Bookings' },
        ]

  const handleLogout = () => {
    logout()
    setOpen(false)
    navigate('/login')
  }

  const nav = links.map((l) => (
    <NavLink key={l.to} to={l.to} end={l.end} className={linkClass} onClick={() => setOpen(false)}>
      {l.label}
    </NavLink>
  ))

  const account = user ? (
    <div className="flex items-center gap-3">
      <span className="text-sm text-slate-500">
        {user.full_name}
        {isAdmin && <span className="ml-2 rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-medium text-indigo-700">Admin</span>}
      </span>
      <button onClick={handleLogout} className="text-sm font-medium text-slate-600 hover:text-slate-900">
        Log out
      </button>
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <NavLink to="/login" className={linkClass} onClick={() => setOpen(false)}>
        Log in
      </NavLink>
      <Link to="/register" onClick={() => setOpen(false)} className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        Sign up
      </Link>
    </div>
  )

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-lg font-bold text-indigo-600">
            ServiceBook
          </Link>
          <nav className="hidden gap-1 md:flex">{nav}</nav>
        </div>
        <div className="hidden md:block">{account}</div>
        <button
          className="rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? '✕' : '☰'}
        </button>
      </div>
      {open && (
        <div className="space-y-3 border-t border-slate-200 px-4 py-3 md:hidden">
          <nav className="space-y-1">{nav}</nav>
          <div className="border-t border-slate-100 pt-3">{account}</div>
        </div>
      )}
    </header>
  )
}

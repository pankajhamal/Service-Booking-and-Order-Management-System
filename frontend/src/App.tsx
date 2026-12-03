import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/layout/Layout'
import { GuestRoute, HomeRedirect, ProtectedRoute } from './components/routing/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import AdminBookingsPage from './pages/admin/AdminBookingsPage'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminServicesPage from './pages/admin/AdminServicesPage'
import CreateBookingPage from './pages/CreateBookingPage'
import CustomerDashboard from './pages/CustomerDashboard'
import LoginPage from './pages/LoginPage'
import MyBookingsPage from './pages/MyBookingsPage'
import NotFoundPage from './pages/NotFoundPage'
import RegisterPage from './pages/RegisterPage'
import ServiceDetailPage from './pages/ServiceDetailPage'
import ServiceListPage from './pages/ServiceListPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomeRedirect />} />

            {/* Public */}
            <Route path="services" element={<ServiceListPage />} />
            <Route path="services/:id" element={<ServiceDetailPage />} />

            {/* Only when logged out */}
            <Route element={<GuestRoute />}>
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
            </Route>

            {/* Customers */}
            <Route element={<ProtectedRoute role="CUSTOMER" />}>
              <Route path="dashboard" element={<CustomerDashboard />} />
              <Route path="services/:id/book" element={<CreateBookingPage />} />
              <Route path="my-bookings" element={<MyBookingsPage />} />
            </Route>

            {/* Admins */}
            <Route path="admin" element={<ProtectedRoute role="ADMIN" />}>
              <Route index element={<AdminDashboard />} />
              <Route path="services" element={<AdminServicesPage />} />
              <Route path="bookings" element={<AdminBookingsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

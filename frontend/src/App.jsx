import { useEffect, useMemo } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import Home from './pages/Home';
import Explore from './pages/Explore';
import VenueDetail from './pages/VenueDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import MyBookings from './pages/renter/MyBookings';
import HostDashboard from './pages/host/HostDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';

const resolveRouteRole = (pathname, userRole) => {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/host')) return 'host';
  if (pathname.startsWith('/bookings')) return 'renter';
  return userRole || 'guest';
};

const App = () => {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const activeRole = useMemo(
    () => resolveRouteRole(pathname, user?.role),
    [pathname, user?.role]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-role', activeRole);
  }, [activeRole]);

  return (
    <div
      className="ss-shell"
      data-role={activeRole}
      data-user-role={user?.role || 'guest'}
    >
      <Navbar />
      <main className="ss-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/venues/:id" element={<VenueDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute allowedRoles={['renter', 'admin']}>
                <MyBookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host"
            element={
              <ProtectedRoute allowedRoles={['host', 'admin']}>
                <HostDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
};

export default App;
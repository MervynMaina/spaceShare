import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import MyBookings from './pages/MyBookings';
import HostDashboard from './pages/HostDashboard';

const HomePlaceholder = () => (
  <div className="container py-5 text-center">
    <h2 className="fw-bold">SpaceShare</h2>
    <p className="text-muted">Discover and book verified event spaces across Kenya.</p>
  </div>
);

const App = () => (
  <>
    <Navbar />
    <Routes>
      <Route path="/" element={<HomePlaceholder />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>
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
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </>
);

export default App;
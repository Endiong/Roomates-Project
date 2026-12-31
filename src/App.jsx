import { Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import SiteBanner from './components/SiteBanner';
import Footer from './components/Footer';
import Roommates from './pages/Roommates';
import Profile from './pages/Profile';
import Memories from './pages/Memories';
import Login from './pages/Login';
import Games from './pages/Games';
import Admin from './pages/Admin';
import './index.css';

function ProtectedRoute({ children }) {
  const { currentUser } = useAuth();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function RoommateOnlyRoute({ children }) {
  const { currentUser, isAdmin } = useAuth();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (isAdmin()) {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

function AppRoutes() {
  const { currentUser } = useAuth();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar />
      <SiteBanner />
      <main style={{ flex: 1 }}>
        <AnimatePresence mode="wait">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<Navigate to={currentUser ? '/memories' : '/login'} replace />} />
            <Route path="/roommates" element={<ProtectedRoute><Roommates /></ProtectedRoute>} />
            <Route path="/profile/:id" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/memories" element={<ProtectedRoute><Memories /></ProtectedRoute>} />
            <Route path="/games" element={<RoommateOnlyRoute><Games /></RoommateOnlyRoute>} />
            <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to={currentUser ? '/memories' : '/login'} replace />} />
          </Routes>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

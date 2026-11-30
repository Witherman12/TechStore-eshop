import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/useAuth';

export function AdminRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-on-surface-variant">
        Φόρτωση...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role !== 'Admin') {
    return (
      <Navigate
        to="/"
        state={{ errorMessage: 'Δεν έχετε δικαιώματα διαχειριστή για αυτή τη σελίδα.' }}
        replace
      />
    );
  }

  return <>{children}</>;
}
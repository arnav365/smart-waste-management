import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from './LoadingSpinner';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
  const warnedRef = useRef(false);

  const isUnauthorized = Boolean(
    isAuthenticated &&
    allowedRoles &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(role)
  );

  const roleHomePath =
    role === 'admin'
      ? '/admin'
      : role === 'worker'
      ? '/worker'
      : '/dashboard';

  useEffect(() => {
    if (isUnauthorized && !warnedRef.current) {
      warnedRef.current = true;
      addToast(
        `Access Denied: ${role?.toUpperCase()} role is not authorized to access ${location.pathname}. Redirected to your authorized portal.`,
        'error'
      );
    }
  }, [isUnauthorized, role, location.pathname, addToast]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <LoadingSpinner text="Verifying authentication & security permissions..." size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Strict role-based redirect
  if (isUnauthorized) {
    return <Navigate to={roleHomePath} replace />;
  }

  return children ? children : <Outlet />;
}


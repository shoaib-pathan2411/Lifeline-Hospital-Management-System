import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="center-screen">
        <p>Loading LifeLine Hospital...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="page-card">
        <h2>Access Denied</h2>
        <p>Your account role ({user.role}) does not have permission to view this page.</p>
      </div>
    );
  }

  return children;
}
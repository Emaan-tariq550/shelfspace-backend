import { Navigate } from "react-router-dom";
import { useAuth, getHomePath } from "../context/AuthContext.jsx";
import Loader from "./Loader.jsx";

function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loader text="Checking your session..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ message: "Please sign in to continue." }} replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={getHomePath(user.role)} replace />;
  }

  return children;
}

export default ProtectedRoute;
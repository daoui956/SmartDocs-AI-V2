import { Navigate, Outlet } from "react-router-dom";

export default function ProtectedRoute() {
  const token = sessionStorage.getItem("access_token");

  return token ? <Outlet /> : <Navigate to="/login" replace />;
}
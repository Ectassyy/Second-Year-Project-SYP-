import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import Login from "./pages/Login.jsx";
import RegisterConsumer from "./pages/RegisterConsumer.jsx";
import SignupBusiness from "./pages/SignupBusiness.jsx";
import VerifyOtp from "./pages/VerifyOtp.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import Home from "./pages/Home.jsx";
import AdminLayout from "./pages/admin/AdminLayout.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import Verification from "./pages/admin/Verification.jsx";

const HOME = { ADMIN: "/admin", BUSINESS_OWNER: "/business/feed", CONSUMER: "/feed" };

function Protected({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="boot" role="status">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME[user.role]} replace />;
  return children;
}
function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="boot" role="status">Loading…</p>;
  return user ? <Navigate to={HOME[user.role]} replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><RegisterConsumer /></GuestOnly>} />
      <Route path="/signup" element={<GuestOnly><SignupBusiness /></GuestOnly>} />
      <Route path="/verify" element={<GuestOnly><VerifyOtp /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
      <Route path="/feed" element={<Protected roles={["CONSUMER"]}><Home title="Consumer feed" /></Protected>} />
      <Route path="/business/feed" element={<Protected roles={["BUSINESS_OWNER"]}><Home title="Business feed" /></Protected>} />
      <Route path="/admin" element={<Protected roles={["ADMIN"]}><AdminLayout /></Protected>}>
        <Route index element={<AdminDashboard />} />
        <Route path="verification" element={<Verification />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

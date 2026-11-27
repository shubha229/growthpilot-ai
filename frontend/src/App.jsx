import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./layouts/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import Onboarding from "./pages/Onboarding";
import Settings from "./pages/Settings";
import Analysis from "./pages/Analysis";
import Campaigns from "./pages/Campaigns";
import ContentStudio from "./pages/ContentStudio";
import Audience from "./pages/Audience";
import Calendar from "./pages/Calendar";
import Creative from "./pages/Creative";
import Resources from "./pages/Resources";
import Pricing from "./pages/Pricing";
import Subscription from "./pages/Subscription";
import AdminBilling from "./pages/AdminBilling";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/content" element={<ContentStudio />} />
          <Route path="/audience" element={<Audience />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/creative" element={<Creative />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/billing" element={<Subscription />} />
          <Route path="/admin/billing" element={<AdminBilling />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

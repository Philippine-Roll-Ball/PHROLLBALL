import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/LandingPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import OrganizationRegister from "./pages/OrganizationRegister";
import NotFound from "./pages/NotFound";
import VerifyQr from "./pages/VerifyQr";
import { GenerateQR } from "./pages/admintab/GenerateQr";
import Unauthorized from "./pages/Unauthorized";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { AuthProvider, useAuth } from "./hook/useAuth";
import { isSuperAdmin } from "./lib/jwt";
import AdminLayout from "./components/AdminLayout";
import Member from "./pages/admintab/Member";
import Admin from "./pages/admintab/Dashboard";
import Organizations from "./pages/admintab/Organizations";
import Applications from "./pages/admintab/Applications";
import ContentManagement from "./pages/admintab/ContentManagement";
import Reports from "./pages/admintab/Reports";
import EventRegistrationPage from "./pages/admintab/EventRegistration";

const queryClient = new QueryClient();

function AdminHome() {
  const { role } = useAuth();
  if (!isSuperAdmin(role)) {
    return <Navigate to="/admin/organizations" replace />;
  }
  return <Admin />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public pages */}
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/verify" element={<VerifyQr />} />
            <Route path="/register" element={<Register />} />
            <Route path="/register/organization" element={<OrganizationRegister />} />
            <Route path="/unauthorized" element={<Unauthorized />} />

            {/* Protected Admin area */}
            <Route
              element={
                <ProtectedRoute allowedRoles={["SuperAdmin", "OrganizationAdmin"]} />
              }
            >
              <Route element={<AdminLayout />}>
                <Route path="/admin" element={<AdminHome />} />
                <Route path="/admin/members" element={<Member />} />
                <Route path="/admin/organizations" element={<Organizations />} />
                <Route path="/admin/events" element={<EventRegistrationPage />} />

                <Route element={<ProtectedRoute allowedRoles={["SuperAdmin"]} />}>
                  <Route path="/admin/reports" element={<Reports />} />
                  <Route path="/admin/content" element={<ContentManagement />} />
                  <Route path="/admin/applications" element={<Applications />} />
                  <Route path="/admin/generate-qr" element={<GenerateQR />} />
                  <Route path="/admin/gallery" element={<Navigate to="/admin/content?tab=gallery" replace />} />
                  <Route path="/admin/news" element={<Navigate to="/admin/content?tab=news" replace />} />
                  <Route path="/admin/settings" element={<Navigate to="/admin/content?tab=channels" replace />} />
                </Route>

                <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

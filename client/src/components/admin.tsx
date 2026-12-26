import { useEffect } from "react";
import { useAuth } from "@/hook/useAuth";
import { hasAnyRole, ROLES } from "@/lib/jwt";
import {
  LayoutDashboard,
  Users,
  QrCode,
  LogOut,
  X,
  Building2,
  ClipboardList,
  FileText,
  BarChart3,
  CalendarCheck,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

const sidebarItems = [
  {
    icon: LayoutDashboard,
    label: "Dashboard",
    key: "dashboard",
    path: "/admin",
    roles: [ROLES.SuperAdmin],
  },
  {
    icon: BarChart3,
    label: "Reports",
    key: "reports",
    path: "/admin/reports",
    roles: [ROLES.SuperAdmin],
  },
  {
    icon: FileText,
    label: "Content",
    key: "content",
    path: "/admin/content",
    roles: [ROLES.SuperAdmin],
  },
  {
    icon: ClipboardList,
    label: "Applications",
    key: "applications",
    path: "/admin/applications",
    roles: [ROLES.SuperAdmin],
  },
  {
    icon: Building2,
    label: "Organizations",
    key: "organizations",
    path: "/admin/organizations",
    roles: [ROLES.SuperAdmin, ROLES.OrganizationAdmin],
  },
  {
    icon: Users,
    label: "Members",
    key: "members",
    path: "/admin/members",
    roles: [ROLES.SuperAdmin, ROLES.OrganizationAdmin],
  },
  {
    icon: CalendarCheck,
    label: "Event Registration",
    key: "events",
    path: "/admin/events",
    roles: [ROLES.OrganizationAdmin],
  },
  {
    icon: QrCode,
    label: "Generate QR",
    key: "generate-qr",
    path: "/admin/generate-qr",
    roles: [ROLES.SuperAdmin],
  },
];

type AdminSidebarProps = {
  open: boolean;
  onClose: () => void;
};

export default function AdminSidebar({ open, onClose }: AdminSidebarProps) {
  const { signOut, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const visibleItems = sidebarItems.filter((item) => hasAnyRole(role, item.roles));

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  // Keep keyboard focus inside the open off-canvas sidebar.
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const sidebar = document.getElementById("admin-sidebar");
      if (!sidebar) return;
      const focusable = Array.from(
        sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const isActive = (path: string) =>
    path === "/admin"
      ? location.pathname === "/admin"
      : location.pathname === path || location.pathname.startsWith(`${path}/`);

  return (
    <>
      {/* SIDEBAR */}
      <aside
        id="admin-sidebar"
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col gradient-dark text-primary-foreground lg:sticky lg:top-0 lg:translate-x-0 ${
          open ? "visible translate-x-0" : "invisible -translate-x-full lg:visible"
        }`}
      >
        <div className="flex items-center justify-between p-6 border-b border-primary-foreground/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full gradient-gold flex items-center justify-center">
              <span className="font-bold text-accent-foreground">PR</span>
            </div>
            <span className="font-display text-xl">Admin</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-2 rounded-lg hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Admin sections">
          {visibleItems.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.key}
                to={item.path}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-white/10 text-white"
                    : "text-white/75 hover:text-white hover:bg-white/5"
                }`}
              >
                <item.icon className="w-5 h-5" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-primary-foreground/10">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-white/75 hover:text-white hover:bg-white/5 transition-colors"
          >
            <LogOut className="w-5 h-5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* OVERLAY */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
    </>
  );
}

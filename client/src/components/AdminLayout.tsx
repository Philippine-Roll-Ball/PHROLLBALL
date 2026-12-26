import { useEffect, useRef, useState } from "react";
import { Bell, Menu, X } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import AdminSidebar from "@/components/admin";
import { useAuth } from "@/hook/useAuth";
import { getInitials, getRoleLabel } from "@/lib/jwt";

const pageMeta: Record<string, { title: string; subtitle: string }> = {
  "/admin": { title: "Dashboard", subtitle: "Overview of the PRBA website." },
  "/admin/members": {
    title: "Players",
    subtitle: "Browse and update player records within your access scope.",
  },
  "/admin/organizations": {
    title: "Organizations",
    subtitle: "Manage PRBA-affiliated organizations and approval statuses.",
  },
  "/admin/applications": {
    title: "Applications",
    subtitle: "Review organization and player registration applications.",
  },
  "/admin/reports": {
    title: "Reports",
    subtitle: "View live PRBA aggregates and recent activity.",
  },
  "/admin/content": {
    title: "Content Management",
    subtitle: "Manage events, news, gallery, public stats, contact, and content options.",
  },
  "/admin/generate-qr": {
    title: "Generate QR",
    subtitle: "Create secure verification QR codes for PRBA records.",
  },
  "/admin/events": {
    title: "Event Registration",
    subtitle: "Register your organization for published PRBA events.",
  },
  "/admin/gallery": {
    title: "Gallery",
    subtitle: "Upload and manage gallery images.",
  },
};

function formatNameFromEmail(email: string | null | undefined): string {
  if (!email) return "Administrator";
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length === 0) return "Administrator";
  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const AdminLayout = () => {
  const location = useLocation();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const hasOpenedSidebarRef = useRef(false);

  const meta = pageMeta[location.pathname] ?? { title: "Admin", subtitle: "" };
  const displayName = user?.name || formatNameFromEmail(user?.email);
  const displayEmail = user?.email ?? "";
  const displayRole = getRoleLabel(user?.role);
  const initials = getInitials(user?.name || user?.email, "AD");

  useEffect(() => {
    const previousTitle = document.title;
    let robotsMeta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const createdRobots = !robotsMeta;
    const previousRobots = robotsMeta?.getAttribute("content") ?? null;

    document.title = `${meta.title} | PRBA Admin`;
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.setAttribute("name", "robots");
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute("content", "noindex, nofollow");

    return () => {
      document.title = previousTitle;
      if (createdRobots) {
        robotsMeta?.remove();
      } else if (robotsMeta && previousRobots !== null) {
        robotsMeta.setAttribute("content", previousRobots);
      }
    };
  }, [meta.title]);

  useEffect(() => {
    if (!sidebarOpen) {
      if (hasOpenedSidebarRef.current) {
        hasOpenedSidebarRef.current = false;
        menuButtonRef.current?.focus();
      }
      return;
    }

    hasOpenedSidebarRef.current = true;
    const closeButton = document.querySelector<HTMLButtonElement>(
      '#admin-sidebar button[aria-label="Close navigation menu"]'
    );
    closeButton?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!notificationRef.current?.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNotificationsOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [notificationsOpen]);

  return (
    <div className="flex min-h-screen w-full bg-muted/30">
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Persistent header */}
        <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md border-b border-border px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                className="lg:hidden inline-flex items-center justify-center rounded-lg border border-border bg-background p-2 text-foreground hover:bg-muted transition-colors"
                aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={sidebarOpen}
                aria-controls="admin-sidebar"
              >
                {sidebarOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-heading font-bold text-foreground truncate">
                  {meta.title}
                </h1>
                {meta.subtitle && (
                  <p className="text-sm text-muted-foreground truncate">{meta.subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              <div className="relative" ref={notificationRef}>
                <button
                  type="button"
                  className="relative p-2 rounded-lg hover:bg-muted transition-colors"
                  aria-label="Notifications"
                  aria-haspopup="true"
                  aria-expanded={notificationsOpen}
                  aria-controls="admin-notifications-panel"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                >
                  <Bell className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
                </button>
                {notificationsOpen && (
                  <div
                    id="admin-notifications-panel"
                    role="dialog"
                    aria-label="Notifications"
                    className="absolute right-0 mt-2 w-72 rounded-xl border border-border bg-card p-4 shadow-lg z-50"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h2 className="text-sm font-semibold text-foreground">Notifications</h2>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="p-1 rounded-md text-muted-foreground hover:text-foreground"
                        aria-label="Close notifications"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      You&apos;re all caught up. There are no new notifications.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-border">
                <div
                  className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-accent-foreground font-heading font-bold text-sm"
                  title={`${displayName}${displayEmail ? ` (${displayEmail})` : ""}`}
                >
                  {initials}
                </div>
                <div className="hidden md:block leading-tight max-w-[220px]">
                  <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {displayRole}
                    {displayEmail ? ` · ${displayEmail}` : ""}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;

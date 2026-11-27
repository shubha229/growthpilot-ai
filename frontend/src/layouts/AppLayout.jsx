import { useEffect, useState } from "react";
import {
  Activity, Bell, Building2, CalendarDays, ChevronDown, ChevronLeft, ChevronRight,
  CreditCard, LayoutDashboard, Library, LogOut, Menu, Palette, PenLine, Settings,
  ShieldCheck, Sparkles, Users, X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const navSections = [
  {
    label: "WORKSPACE",
    items: [
      { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { to: "/onboarding", label: "Business profile", icon: Building2 },
    ],
  },
  {
    label: "GROW YOUR BUSINESS",
    items: [
      { to: "/content", label: "Content studio", icon: PenLine },
      { to: "/campaigns", label: "Campaigns", icon: Sparkles },
      { to: "/audience", label: "Audience insights", icon: Users },
      { to: "/analysis", label: "Analytics", icon: Activity },
    ],
  },
  {
    label: "TOOLS",
    items: [
      { to: "/calendar", label: "Marketing calendar", icon: CalendarDays },
      { to: "/creative", label: "Creative studio", icon: Palette },
      { to: "/resources", label: "Resource library", icon: Library },
    ],
  },
];

const pageNames = {
  ...Object.fromEntries(navSections.flatMap((section) => section.items.map(({ to, label }) => [to, label]))),
  "/pricing": "Plans & pricing",
  "/billing": "Subscription",
  "/admin/billing": "Billing administration",
};

function BrandMark() {
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue to-teal text-white shadow-md shadow-blue/20">
      <Sparkles size={18} strokeWidth={2.2} />
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#10243A] bg-teal" />
    </span>
  );
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState("");
  const [businesses, setBusinesses] = useState([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState(localStorage.getItem("growthpilot_business_id") || "");
  const [businessError, setBusinessError] = useState("");
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const displayName = typeof user?.name === "string" ? user.name.trim() : "";
  const pageName = pageNames[location.pathname] || "Growth workspace";

  useEffect(() => {
    setMobileOpen(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const showUpgrade = (event) => setUpgradeMessage(event.detail || "Upgrade your plan to use this feature.");
    window.addEventListener("growthpilot:upgrade-required", showUpgrade);
    return () => window.removeEventListener("growthpilot:upgrade-required", showUpgrade);
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setBusinesses([]);
      setSelectedBusinessId("");
      return undefined;
    }
    const controller = new AbortController();
    const loadBusinesses = async () => {
      try {
        const { data } = await api.get("/businesses", { signal: controller.signal });
        if (controller.signal.aborted) return;
        setBusinesses(data);
        const savedId = localStorage.getItem("growthpilot_business_id");
        const selected = data.some((business) => business.id === savedId) ? savedId : data[0]?.id || "";
        setSelectedBusinessId(selected);
        if (selected) localStorage.setItem("growthpilot_business_id", selected);
        else localStorage.removeItem("growthpilot_business_id");
        setBusinessError("");
      } catch (error) {
        if (!controller.signal.aborted) {
          setBusinessError(error.response?.data?.detail || "Business profiles could not be loaded.");
        }
      }
    };
    const refresh = () => loadBusinesses();
    loadBusinesses();
    window.addEventListener("growthpilot:businesses-updated", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("growthpilot:businesses-updated", refresh);
    };
  }, [user?.id]);

  const signOut = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-canvas text-navy">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[268px] flex-col border-r border-white/10 bg-[#10243A] text-white shadow-floating transition-[width,transform] duration-300 lg:translate-x-0 ${collapsed ? "lg:w-[84px]" : ""} ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className={`flex h-[76px] items-center border-b border-white/[0.08] px-5 ${collapsed ? "lg:justify-center lg:px-3" : "justify-between"}`}>
          <button onClick={() => navigate("/dashboard")} className={`flex items-center gap-3 text-left ${collapsed ? "lg:justify-center" : ""}`} aria-label="GrowthPilot home">
            <BrandMark />
            <span className={collapsed ? "lg:hidden" : ""}>
              <span className="font-display block text-[16px] font-extrabold tracking-tight">GrowthPilot</span>
              <span className="mt-0.5 block text-[10px] font-medium tracking-[0.16em] text-slate-400">GROW WITH INTENTION</span>
            </span>
          </button>
          <button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close navigation"><X size={18} /></button>
        </div>

        <div className="px-4 pt-5">
          <div className={`flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.05] p-3 ${collapsed ? "lg:justify-center lg:px-2" : ""}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue/20 text-blue-200"><Building2 size={16} /></span>
            <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
              {businesses.length > 1 ? <select aria-label="Active business profile" value={selectedBusinessId} onChange={(event) => {
                localStorage.setItem("growthpilot_business_id", event.target.value);
                setSelectedBusinessId(event.target.value);
              }} className="w-full border-0 bg-transparent p-0 text-xs font-semibold text-white focus:ring-0">
                {businesses.map((business) => <option key={business.id} value={business.id} className="text-navy">{business.name}</option>)}
              </select> : <p className="truncate text-xs font-semibold text-white">{businesses[0]?.name || (displayName ? `${displayName}'s workspace` : "Your workspace")}</p>}
              <p className="mt-0.5 truncate text-[10px] text-slate-400">{businesses.length > 1 ? "Select active profile" : businesses[0]?.category || "Growth plan"}</p>
            </div>
            <span className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-teal ${collapsed ? "lg:hidden" : ""}`} />
          </div>
        </div>

        <nav aria-label="Main navigation" className="scrollbar-subtle mt-5 flex-1 space-y-6 overflow-y-auto px-3 pb-5">
          {navSections.map((section) => (
            <div key={section.label}>
              <p className={`mb-2 px-3 text-[9px] font-bold tracking-[0.18em] text-slate-500 ${collapsed ? "lg:hidden" : ""}`}>{section.label}</p>
              <div className="space-y-1">
                {section.items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    title={collapsed ? label : undefined}
                    end={to === "/dashboard"}
                    className={({ isActive }) => `group relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-colors ${collapsed ? "lg:justify-center lg:px-0" : ""} ${isActive ? "bg-white/[0.11] text-white shadow-inner" : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"}`}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-teal" />}
                        <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} className={isActive ? "text-teal" : "text-slate-500 group-hover:text-slate-300"} />
                        <span className={collapsed ? "lg:hidden" : ""}>{label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.08] p-3">
          <NavLink to="/pricing" title={collapsed ? "Plans & pricing" : undefined} className={({ isActive }) => `mb-1 flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium ${collapsed ? "lg:justify-center lg:px-0" : ""} ${isActive ? "bg-white/[0.1] text-white" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"}`}>
            <Sparkles size={17} />
            <span className={collapsed ? "lg:hidden" : ""}>Plans & pricing</span>
          </NavLink>
          <NavLink to="/billing" title={collapsed ? "Subscription" : undefined} className={({ isActive }) => `mb-1 flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium ${collapsed ? "lg:justify-center lg:px-0" : ""} ${isActive ? "bg-white/[0.1] text-white" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"}`}>
            <CreditCard size={17} />
            <span className={collapsed ? "lg:hidden" : ""}>Subscription</span>
          </NavLink>
          {user?.is_admin && <NavLink to="/admin/billing" title={collapsed ? "Billing administration" : undefined} className={({ isActive }) => `mb-1 flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium ${collapsed ? "lg:justify-center lg:px-0" : ""} ${isActive ? "bg-white/[0.1] text-white" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"}`}>
            <ShieldCheck size={17} />
            <span className={collapsed ? "lg:hidden" : ""}>Billing admin</span>
          </NavLink>}
          <NavLink to="/settings" title={collapsed ? "Settings" : undefined} className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium ${collapsed ? "lg:justify-center lg:px-0" : ""} ${isActive ? "bg-white/[0.1] text-white" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"}`}>
            <Settings size={17} />
            <span className={collapsed ? "lg:hidden" : ""}>Settings</span>
          </NavLink>
          <div className={`mt-3 flex items-center gap-3 rounded-xl bg-white/[0.05] p-2.5 ${collapsed ? "lg:justify-center" : ""}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-teal text-xs font-bold text-white">{displayName ? displayName[0].toUpperCase() : "G"}</span>
            <span className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
              <span className="block truncate text-xs font-semibold">{displayName || "GrowthPilot user"}</span>
              <span className="mt-0.5 block truncate text-[10px] text-slate-500">{user?.email || "Small business workspace"}</span>
            </span>
            <button onClick={signOut} title="Sign out" className={`rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-white ${collapsed ? "lg:hidden" : ""}`} aria-label="Sign out"><LogOut size={15} /></button>
          </div>
        </div>

        <button onClick={() => setCollapsed((value) => !value)} className="absolute -right-3 top-[86px] hidden h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-soft hover:text-blue lg:flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </aside>

      {mobileOpen && <button aria-label="Close navigation overlay" className="fixed inset-0 z-30 bg-navy/35 backdrop-blur-[2px] lg:hidden" onClick={() => setMobileOpen(false)} />}

      <div className={`min-h-screen transition-[padding] duration-300 ${collapsed ? "lg:pl-[84px]" : "lg:pl-[268px]"}`}>
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-line/80 bg-white/90 px-4 backdrop-blur-xl sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-xl border border-line p-2 text-navy hover:bg-slate-50 lg:hidden" aria-label="Open navigation"><Menu size={19} /></button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
                <span className="hidden sm:inline">Workspace</span><span className="hidden text-slate-300 sm:inline">/</span>
                <span className="truncate text-slate-600">{pageName}</span>
              </div>
              <p className="mt-1 truncate font-display text-[15px] font-bold tracking-tight text-navy">{pageName}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="relative">
              <button onClick={() => { setNotificationsOpen((value) => !value); setProfileOpen(false); }} aria-label="Notifications" aria-expanded={notificationsOpen} className={`relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-navy ${notificationsOpen ? "bg-slate-100 text-navy" : ""}`}>
                <Bell size={18} strokeWidth={1.8} />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-teal ring-2 ring-white" />
              </button>
              {notificationsOpen && <div className="absolute right-0 top-12 z-30 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-4 shadow-floating">
                <div className="flex items-center justify-between"><h2 className="font-display text-sm font-bold text-navy">Notifications</h2><span className="rounded-full bg-teal/10 px-2 py-1 text-[10px] font-bold text-teal-700">All clear</span></div>
                <div className="mt-4 rounded-xl bg-canvas px-4 py-5 text-center"><span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-400 shadow-soft"><Bell size={16} /></span><p className="mt-3 text-xs font-semibold text-slate-700">You&apos;re all caught up</p><p className="mt-1 text-[11px] leading-5 text-slate-500">Important workspace updates will appear here.</p></div>
              </div>}
            </div>
            <div className="relative">
              <button onClick={() => { setProfileOpen((value) => !value); setNotificationsOpen(false); }} aria-expanded={profileOpen} className="flex items-center gap-2 rounded-xl p-1.5 pr-2 text-left hover:bg-slate-100">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue to-teal text-xs font-bold text-white">{displayName ? displayName[0].toUpperCase() : "G"}</span>
                <span className="hidden max-w-[130px] truncate text-xs font-semibold text-navy sm:block">{displayName || "My account"}</span>
                <ChevronDown size={14} className="hidden text-slate-400 sm:block" />
              </button>
              {profileOpen && <div className="absolute right-0 top-12 z-30 w-56 rounded-2xl border border-line bg-white p-2 shadow-floating">
                <div className="border-b border-line px-3 py-2"><p className="truncate text-xs font-bold text-navy">{displayName || "GrowthPilot user"}</p><p className="mt-1 truncate text-[11px] text-slate-500">{user?.email}</p></div>
                <button onClick={() => { setProfileOpen(false); navigate("/settings"); }} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-slate-600 hover:bg-canvas"><Settings size={15} />Account settings</button>
                <button onClick={signOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"><LogOut size={15} />Sign out</button>
              </div>}
            </div>
          </div>
        </header>
        <main className="mx-auto min-h-[calc(100vh-76px)] max-w-[1500px] px-4 py-6 sm:px-7 sm:py-8 xl:px-10">
          {businessError && <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">{businessError}</p>}
          <div key={`${location.pathname}:${selectedBusinessId}`} className="page-enter"><Outlet /></div>
        </main>
      </div>
      {upgradeMessage && <div role="alert" className="fixed bottom-4 right-4 z-50 flex max-w-[min(420px,calc(100vw-2rem))] items-start gap-3 rounded-2xl border border-blue/15 bg-white p-4 shadow-floating">
        <Sparkles size={17} className="mt-0.5 shrink-0 text-blue" />
        <div className="min-w-0 flex-1"><p className="text-xs font-semibold leading-5 text-navy">{upgradeMessage}</p><Link to="/pricing" onClick={() => setUpgradeMessage("")} className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue hover:underline">Compare plans <ChevronRight size={13} /></Link></div>
        <button type="button" onClick={() => setUpgradeMessage("")} className="rounded-lg p-1 text-slate-400 hover:bg-canvas" aria-label="Dismiss upgrade notice"><X size={15} /></button>
      </div>}
    </div>
  );
}

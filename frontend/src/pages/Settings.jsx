import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Building2, CheckCircle2, KeyRound, LogOut, Plus, ShieldCheck, UserRound } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/PageHeader";

function BusinessProfiles() {
  const [businesses, setBusinesses] = useState([]);
  const [limit, setLimit] = useState(1);
  const [canCreateMultiple, setCanCreateMultiple] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.get("/businesses", { signal: controller.signal }),
      api.get("/subscriptions/current", { signal: controller.signal }),
    ]).then(([businessResponse, subscriptionResponse]) => {
      setBusinesses(businessResponse.data);
      setLimit(subscriptionResponse.data.plan.limits.business_profiles);
      setCanCreateMultiple(Boolean(subscriptionResponse.data.plan.features.multiple_business_profiles));
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err.response?.data?.detail || "Business profiles could not be loaded.");
    });
    return () => controller.abort();
  }, []);

  const canAdd = canCreateMultiple && businesses.length < limit;

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-soft lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue/10 text-blue"><Building2 size={17} /></span><div><h2 className="font-display text-sm font-extrabold text-navy">Business profiles</h2><p className="mt-1 text-[10px] text-slate-500">{businesses.length} of {limit} profile{limit === 1 ? "" : "s"} on your plan</p></div></div>
        {canAdd && <Link to="/onboarding?new_profile=1" className="inline-flex items-center gap-2 rounded-xl bg-navy px-3.5 py-2.5 text-xs font-bold text-white hover:bg-blue"><Plus size={14} />Add profile</Link>}
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      {businesses.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{businesses.map((business) => <article key={business.id} className="rounded-xl border border-line bg-canvas/50 p-4"><p className="truncate text-xs font-bold text-navy">{business.name}</p><p className="mt-1 truncate text-[10px] text-slate-500">{business.category} · {business.location || "Location not set"}</p><p className="mt-2 text-[9px] text-slate-400">{business.onboarding_complete ? "Profile complete" : "Setup in progress"}</p></article>)}</div> : !error && <p className="mt-4 text-xs text-slate-500">Complete onboarding to create your first profile.</p>}
      {!canAdd && !error && businesses.length >= limit && <p className="mt-3 text-[10px] text-slate-500">Need more brands? <Link to="/pricing" className="font-bold text-blue hover:underline">Explore Business</Link>.</p>}
    </section>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [passwords, setPasswords] = useState({ current_password: "", new_password: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const changePassword = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    setSaving(true);
    try {
      await api.post("/auth/change-password", passwords);
      setMessage("Your password has been updated.");
      setPasswords({ current_password: "", new_password: "" });
    } catch (err) {
      setError(err.response?.data?.detail || "Could not change your password.");
    } finally {
      setSaving(false);
    }
  };

  const signOut = () => {
    logout();
    navigate("/login");
  };

  const initial = user?.name?.trim()?.[0]?.toUpperCase() || "G";

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Your workspace, your way" title="Settings" description="Manage your account details and keep your workspace secure." />
      {message && <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-teal/20 bg-teal/5 px-4 py-3 text-xs font-semibold text-teal-800"><CheckCircle2 size={15} />{message}</div>}
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
          <div className="flex items-center gap-3 border-b border-line px-5 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue/10 text-blue"><UserRound size={17} /></span><div><h2 className="font-display text-sm font-extrabold text-navy">Account information</h2><p className="mt-0.5 text-[10px] text-slate-500">The details associated with your account.</p></div></div>
          <div className="flex items-center gap-4 p-5"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue to-teal font-display text-xl font-extrabold text-white">{initial}</span><div><p className="font-display text-sm font-extrabold text-navy">{user?.name || "GrowthPilot user"}</p><p className="mt-1 text-xs text-slate-500">{user?.email}</p><span className="mt-2 inline-flex items-center gap-1 rounded-full bg-teal/10 px-2.5 py-1 text-[9px] font-bold text-teal-800"><ShieldCheck size={11} /> Account active</span></div></div>
          <div className="grid gap-3 border-t border-line bg-canvas/60 p-5 sm:grid-cols-2"><div className="rounded-xl bg-white p-3"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Name</p><p className="mt-1 text-xs font-semibold text-navy">{user?.name}</p></div><div className="rounded-xl bg-white p-3"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Email address</p><p className="mt-1 break-all text-xs font-semibold text-navy">{user?.email}</p></div></div>
        </section>

        <form onSubmit={changePassword} className="rounded-2xl border border-line bg-white p-5 shadow-soft">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal/10 text-teal-700"><KeyRound size={17} /></span>
          <h2 className="font-display mt-4 text-sm font-extrabold text-navy">Change password</h2>
          <p className="mt-1 text-[10px] leading-5 text-slate-500">Choose a unique password with at least eight characters.</p>
          <div className="mt-4 space-y-3">
            <label className="block text-[10px] font-bold text-slate-600">Current password<input required type="password" autoComplete="current-password" value={passwords.current_password} onChange={(event) => setPasswords((current) => ({ ...current, current_password: event.target.value }))} placeholder="Enter current password" className="mt-1.5 w-full px-3 py-2.5 text-xs font-normal" /></label>
            <label className="block text-[10px] font-bold text-slate-600">New password<input required minLength={8} type="password" autoComplete="new-password" value={passwords.new_password} onChange={(event) => setPasswords((current) => ({ ...current, new_password: event.target.value }))} placeholder="At least 8 characters" className="mt-1.5 w-full px-3 py-2.5 text-xs font-normal" /></label>
          </div>
          <button disabled={saving} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-xs font-bold text-white hover:bg-blue disabled:opacity-60">{saving ? "Updating…" : "Update password"}<ArrowRight size={14} /></button>
        </form>

        <BusinessProfiles />

        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-rose-100 bg-white p-5 shadow-soft lg:col-span-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-500"><LogOut size={17} /></span><div><h2 className="font-display text-sm font-extrabold text-navy">Sign out of GrowthPilot</h2><p className="mt-1 text-[11px] text-slate-500">End this session on the current device.</p></div></div>
          <button onClick={signOut} className="rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50">Sign out</button>
        </section>
      </div>
    </div>
  );
}

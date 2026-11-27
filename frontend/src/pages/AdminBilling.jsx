import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, CreditCard, Users } from "lucide-react";
import { Navigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/PageHeader";

const formatMoney = (paise) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format((paise || 0) / 100);

const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-IN") : "—";

export default function AdminBilling() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.is_admin) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    api.get("/admin/billing", { signal: controller.signal })
      .then(({ data: response }) => setData(response))
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load billing metrics.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user?.is_admin]);

  if (!user?.is_admin) return <Navigate to="/dashboard" replace />;
  if (loading) return <div className="mx-auto max-w-7xl"><div className="h-10 w-72 animate-pulse rounded-lg bg-white" /><div className="mt-6 grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-white" />)}</div></div>;

  const cards = [
    { label: "Total subscribers", value: data?.total_subscribers ?? 0, icon: Users, tone: "blue" },
    { label: "Free users", value: data?.free_users ?? 0, icon: Activity, tone: "slate" },
    { label: "Pro subscribers", value: data?.pro_users ?? 0, icon: CreditCard, tone: "teal" },
    { label: "Business subscribers", value: data?.business_users ?? 0, icon: Users, tone: "blue" },
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader eyebrow="Administrator workspace" title="Billing overview" description="Subscription mix, recurring revenue, and recent payment activity." />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      <section className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => <article key={label} className="rounded-2xl border border-line bg-white p-5 shadow-soft"><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone === "teal" ? "bg-teal/10 text-teal-700" : tone === "blue" ? "bg-blue/10 text-blue" : "bg-slate-100 text-slate-500"}`}><Icon size={17} /></span><p className="mt-4 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p><p className="font-display mt-1 text-2xl font-extrabold text-navy">{value}</p></article>)}
      </section>
      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-line bg-white p-5 shadow-soft"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Monthly recurring revenue</p><p className="font-display mt-2 text-2xl font-extrabold text-navy">{formatMoney(data?.mrr_paise)}</p><p className="mt-1 text-[10px] text-slate-500">Annual subscriptions normalized to a monthly amount.</p></article>
        <article className="rounded-2xl border border-line bg-white p-5 shadow-soft"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Active subscriptions</p><p className="font-display mt-2 text-2xl font-extrabold text-navy">{data?.active_subscriptions ?? 0}</p><p className="mt-1 text-[10px] text-slate-500">Paid accounts currently within their billing period.</p></article>
        <article className="rounded-2xl border border-line bg-white p-5 shadow-soft"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Cancelled subscriptions</p><p className="font-display mt-2 text-2xl font-extrabold text-navy">{data?.cancelled_subscriptions ?? 0}</p><p className="mt-1 text-[10px] text-slate-500">Subscriptions whose cancellation has been recorded.</p></article>
      </section>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex items-center justify-between border-b border-line p-5"><div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Recent activity</p><h2 className="font-display mt-1 text-sm font-extrabold text-navy">Payment transactions</h2></div><span className="rounded-full bg-canvas px-2.5 py-1 text-[10px] font-bold text-slate-500">Last 25</span></div>
        {data?.recent_transactions?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-canvas/70 text-[10px] uppercase tracking-[0.1em] text-slate-400"><tr><th className="px-5 py-3">Account</th><th className="px-5 py-3">Payment ID</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Date</th></tr></thead><tbody className="divide-y divide-line">{data.recent_transactions.map((transaction) => <tr key={transaction.id}><td className="px-5 py-3 font-semibold text-navy">{transaction.user_email || "—"}</td><td className="px-5 py-3 text-slate-500">{transaction.gateway_payment_id || "—"}</td><td className="px-5 py-3 font-bold text-navy">{formatMoney(transaction.amount_paise)}</td><td className="px-5 py-3 capitalize text-slate-600">{transaction.status}</td><td className="px-5 py-3 text-slate-500">{formatDate(transaction.created_at)}</td></tr>)}</tbody></table></div> : <p className="p-6 text-xs text-slate-500">Payment transactions will appear here after verified billing events.</p>}
      </section>
      <p className="mt-4 flex items-center gap-1.5 text-[10px] text-slate-400">Access is restricted to configured administrator accounts.<ArrowUpRight size={12} /></p>
    </div>
  );
}

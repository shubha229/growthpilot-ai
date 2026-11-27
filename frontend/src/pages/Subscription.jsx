import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, CreditCard, ExternalLink, ReceiptText, RefreshCw, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../services/api";
import PageHeader from "../components/PageHeader";

const formatMoney = (paise) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format((paise || 0) / 100);

const formatDate = (value) => value
  ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
  : "Not scheduled";

function errorText(error) {
  const detail = error.response?.data?.detail;
  return typeof detail === "string" ? detail : detail?.message || "Could not load billing details.";
}

export default function Subscription() {
  const [data, setData] = useState(null);
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = async (signal) => {
    const [current, paymentHistory, invoiceHistory] = await Promise.all([
      api.get("/subscriptions/current", { signal }),
      api.get("/payments/history", { signal }),
      api.get("/invoices", { signal }),
    ]);
    setData(current.data);
    setPayments(paymentHistory.data);
    setInvoices(invoiceHistory.data);
  };

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal)
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorText(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const cancel = async () => {
    if (!window.confirm("Cancel at the end of your current billing period? You'll keep paid access until then.")) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api.post("/subscriptions/cancel", { cancel_at_cycle_end: true });
      await refresh();
      setNotice("Cancellation is scheduled. Your paid plan stays active until the renewal date.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-6xl"><div className="h-10 w-64 animate-pulse rounded-lg bg-white" /><div className="mt-6 h-64 animate-pulse rounded-2xl bg-white" /></div>;

  const plan = data?.plan;
  const subscription = data?.subscription;
  const pending = data?.pending_subscription;
  const limit = data?.usage?.ai_operations_limit;
  const usagePercent = limit ? Math.min(100, (data.usage.ai_operations_used / limit) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Your account" title="Subscription & billing" description="Review your plan, manage renewals, and find your payment records." />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {notice && <div role="status" className="mb-5 rounded-xl border border-teal/20 bg-teal/5 px-4 py-3 text-sm font-medium text-teal-800">{notice}</div>}

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue/10 to-teal/10 text-blue"><CreditCard size={20} /></span>
            <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Current subscription</p><h2 className="font-display mt-1 text-xl font-extrabold text-navy">{plan?.name || "Free"} plan</h2></div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold capitalize ${subscription?.status === "active" ? "bg-teal/10 text-teal-800" : subscription ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
            {subscription?.status === "active" ? <CheckCircle2 size={13} /> : <RefreshCw size={13} />}{subscription?.status || "free"}
          </span>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Billing amount</p><p className="mt-2 font-display text-lg font-extrabold text-navy">{subscription ? formatMoney(subscription.amount_paise) : "₹0"}<span className="ml-1 text-[11px] font-semibold text-slate-400">/{subscription?.billing_cycle === "annual" ? "year" : subscription ? "month" : "month"}</span></p></div>
          <div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Billing cycle</p><p className="mt-2 text-sm font-bold capitalize text-navy">{subscription?.billing_cycle || "No billing"}</p></div>
          <div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Next billing date</p><p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-navy"><CalendarDays size={14} className="text-blue" />{subscription?.cancel_at_cycle_end ? "No renewal" : formatDate(subscription?.renewal_date)}</p></div>
          <div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">AI operations this month</p><p className="mt-2 text-sm font-bold text-navy">{data?.usage?.ai_operations_used || 0} / {limit ?? "—"}</p>{limit && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue to-teal" style={{ width: `${usagePercent}%` }} /></div>}</div>
        </div>
        {subscription?.pending_plan_code && <div role="status" className="mx-5 mb-4 rounded-xl bg-blue/[0.05] px-4 py-3 text-xs text-blue-800 sm:mx-6">A change to the <strong className="capitalize">{subscription.pending_plan_code}</strong> plan ({subscription.pending_billing_cycle}) is pending provider confirmation.</div>}
        {subscription?.cancel_at_cycle_end && <div className="mx-5 mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:mx-6">Your subscription is set to end on {formatDate(subscription.expiry_date || subscription.renewal_date)}.</div>}
        {pending && !subscription && <div className="mx-5 mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:mx-6">Checkout for {pending.plan_code} is awaiting payment confirmation.</div>}
        <div className="flex flex-wrap gap-2 border-t border-line bg-canvas/60 p-4 sm:px-6">
          <Link to="/pricing" className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-xs font-bold text-white hover:bg-blue">{subscription ? "Upgrade or change plan" : "Explore plans"}<ArrowRight size={14} /></Link>
          {subscription && !subscription.cancel_at_cycle_end && <button type="button" onClick={cancel} disabled={saving} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"><XCircle size={14} />{saving ? "Scheduling…" : "Cancel subscription"}</button>}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue/10 text-blue"><CreditCard size={17} /></span><div><h2 className="font-display text-sm font-extrabold text-navy">Payment history</h2><p className="mt-1 text-[10px] text-slate-500">Recent subscription transactions.</p></div></div>
          {payments.length ? <div className="mt-4 divide-y divide-line">{payments.map((payment) => <div key={payment.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-xs font-bold text-navy">{payment.gateway_payment_id || "Payment attempt"}</p><p className="mt-1 text-[10px] text-slate-400">{formatDate(payment.created_at)}</p></div><div className="shrink-0 text-right"><p className="text-xs font-bold text-navy">{formatMoney(payment.amount_paise)}</p><p className={`mt-1 text-[10px] font-semibold capitalize ${payment.status === "captured" ? "text-teal-700" : "text-slate-500"}`}>{payment.status}</p></div></div>)}</div> : <p className="mt-5 rounded-xl bg-canvas px-4 py-5 text-xs text-slate-500">Your completed and attempted payments will appear here.</p>}
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal/10 text-teal-700"><ReceiptText size={17} /></span><div><h2 className="font-display text-sm font-extrabold text-navy">Invoices</h2><p className="mt-1 text-[10px] text-slate-500">Invoices issued by Razorpay for paid cycles.</p></div></div>
          {invoices.length ? <div className="mt-4 divide-y divide-line">{invoices.map((invoice) => <div key={invoice.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-xs font-bold text-navy">{invoice.invoice_number || invoice.gateway_invoice_id}</p><p className="mt-1 text-[10px] text-slate-400">{formatDate(invoice.issued_at)}</p></div><div className="flex shrink-0 items-center gap-3"><span className="text-xs font-bold text-navy">{formatMoney(invoice.amount_paise)}</span>{invoice.invoice_url && <a href={invoice.invoice_url} target="_blank" rel="noreferrer" aria-label={`Open invoice ${invoice.invoice_number || invoice.gateway_invoice_id}`} className="rounded-lg p-2 text-blue hover:bg-blue/5"><ExternalLink size={14} /></a>}</div></div>)}</div> : <p className="mt-5 rounded-xl bg-canvas px-4 py-5 text-xs text-slate-500">Your invoices will appear after Razorpay reports a paid billing cycle.</p>}
        </section>
      </div>
    </div>
  );
}

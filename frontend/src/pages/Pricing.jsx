import { useEffect, useState } from "react";
import { ArrowRight, Check, CircleHelp, Crown, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/PageHeader";

const formatMoney = (paise) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format((paise || 0) / 100);

function getErrorMessage(error) {
  const detail = error.response?.data?.detail;
  return typeof detail === "string" ? detail : detail?.message || "We couldn't update your subscription. Please try again.";
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  const existing = document.querySelector('script[data-growthpilot-razorpay="true"]');
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.growthpilotRazorpay = "true";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded."));
    document.body.appendChild(script);
  });
}

function planFeatures(plan) {
  const features = [
    `${plan.limits.ai_operations_per_month.toLocaleString("en-IN")} AI operations per month`,
    plan.code === "free" ? "Up to 3 campaigns" : plan.code === "business" ? "Unlimited campaigns" : "Up to 15 active campaigns",
    `${plan.limits.business_profiles} business profile${plan.limits.business_profiles === 1 ? "" : "s"}`,
    plan.features.basic_analytics && "Basic analytics",
    plan.features.advanced_analytics && "Advanced analytics",
    plan.features.ai_recommendations && "AI marketing recommendations",
    plan.features.multiple_social_platforms ? "Multiple social platforms" : "Instagram content generation",
    plan.features.advanced_audience_insights && "Advanced audience insights",
    plan.features.competitor_analysis && "Competitor analysis",
    plan.features.team_collaboration && "Team collaboration",
    plan.features.detailed_reports && "Detailed reports",
  ];
  return features.filter(Boolean);
}

export default function Pricing() {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [current, setCurrent] = useState(null);
  const [cycle, setCycle] = useState("monthly");
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = async (signal) => {
    const [planResponse, currentResponse] = await Promise.all([
      api.get("/plans", { signal }),
      api.get("/subscriptions/current", { signal }),
    ]);
    setPlans(planResponse.data);
    setCurrent(currentResponse.data);
  };

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal)
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const startCheckout = async (plan) => {
    const { data } = await api.post("/subscriptions/create", {
      plan_code: plan.code,
      billing_cycle: cycle,
    });
    await loadRazorpay();
    if (!window.Razorpay) throw new Error("Razorpay Checkout is unavailable in this browser.");
    const checkout = new window.Razorpay({
      key: data.key_id,
      subscription_id: data.razorpay_subscription_id,
      name: "GrowthPilot",
      description: `${plan.name} · ${cycle} billing`,
      prefill: { name: user?.name || "", email: user?.email || "" },
      theme: { color: "#2563EB" },
      handler: async (response) => {
        try {
          const verification = await api.post("/payments/verify", {
            subscription_id: data.subscription_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_subscription_id: response.razorpay_subscription_id,
            razorpay_signature: response.razorpay_signature,
          });
          await refresh();
          setNotice(verification.data.status === "active"
            ? "Payment verified. Your subscription is active."
            : "Payment received. Your plan will activate once Razorpay confirms the subscription.");
        } catch (verificationError) {
          setError(getErrorMessage(verificationError));
        } finally {
          setBusyPlan("");
        }
      },
      modal: {
        ondismiss: () => setBusyPlan(""),
      },
    });
    checkout.on("payment.failed", (response) => {
      setError(response.error?.description || "Payment wasn't completed. You can try again.");
      setBusyPlan("");
    });
    checkout.open();
  };

  const choosePlan = async (plan) => {
    setError("");
    setNotice("");
    setBusyPlan(plan.code);
    try {
      const currentSubscription = current?.subscription;
      if (plan.code === "free") {
        if (currentSubscription) {
          await api.post("/subscriptions/cancel", { cancel_at_cycle_end: true });
          await refresh();
          setNotice("Your plan will move to Free at the end of the current billing period.");
        }
      } else if (currentSubscription) {
        const { data } = await api.post("/subscriptions/change", {
          plan_code: plan.code,
          billing_cycle: cycle,
        });
        await refresh();
        setNotice(data.schedule_change_at === "now"
          ? "Your upgrade was sent to Razorpay and will apply after provider confirmation."
          : "Your plan change is scheduled for the end of the current billing period.");
      } else {
        await startCheckout(plan);
      }
    } catch (err) {
      setError(getErrorMessage(err));
      setBusyPlan("");
    }
  };

  const currentCode = current?.plan?.code || "free";
  const annualSavings = (plan) => (plan.monthly_price_paise * 12) - plan.annual_price_paise;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow="Plans that grow with you"
        title="Simple pricing. Room to grow."
        description="Start free, then upgrade when your business needs more momentum."
      />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {notice && <div role="status" className="mb-5 rounded-xl border border-teal/20 bg-teal/5 px-4 py-3 text-sm font-medium text-teal-800">{notice}</div>}

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4 shadow-soft sm:px-6">
        <div>
          <p className="font-display text-sm font-extrabold text-navy">Choose your billing rhythm</p>
          <p className="mt-1 text-xs text-slate-500">Annual plans include two months free.</p>
        </div>
        <div role="group" aria-label="Billing cycle" className="inline-flex rounded-xl bg-canvas p-1">
          {["monthly", "annual"].map((item) => (
            <button key={item} type="button" onClick={() => setCycle(item)} aria-pressed={cycle === item}
              className={`rounded-lg px-4 py-2 text-xs font-bold capitalize transition ${cycle === item ? "bg-white text-navy shadow-soft" : "text-slate-500 hover:text-navy"}`}>
              {item}{item === "annual" && <span className="ml-1.5 text-teal-700">Save 2 months</span>}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-3">{[0, 1, 2].map((item) => <div key={item} className="h-[430px] animate-pulse rounded-2xl bg-white shadow-soft" />)}</div>
      ) : (
        <div className="grid items-stretch gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = currentCode === plan.code;
            const price = cycle === "annual" ? plan.annual_price_paise : plan.monthly_price_paise;
            const featured = plan.code === "pro";
            return (
              <article key={plan.code} className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-floating ${featured ? "border-blue/40 ring-2 ring-blue/10 lg:-mt-2 lg:mb-2" : "border-line"}`}>
                {featured && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-blue to-teal px-3 py-1 text-[10px] font-bold text-white shadow-sm">MOST POPULAR</span>}
                <div className="flex items-start justify-between gap-2">
                  <div><h2 className="font-display text-xl font-extrabold text-navy">{plan.name}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{plan.description}</p></div>
                  {featured ? <Crown size={20} className="text-blue" /> : <Sparkles size={20} className="text-teal" />}
                </div>
                <div className="mt-6 min-h-[78px]">
                  <p className="font-display text-4xl font-extrabold tracking-tight text-navy">{formatMoney(price)}<span className="ml-1 text-sm font-semibold text-slate-400">/{cycle === "annual" ? "year" : "month"}</span></p>
                  {cycle === "annual" && price > 0 && <p className="mt-1 text-[11px] text-slate-500">{formatMoney(Math.round(price / 12))} per month, billed annually · save {formatMoney(annualSavings(plan))}</p>}
                  {plan.code === "free" && cycle === "annual" && <p className="mt-1 text-[11px] text-slate-500">No charge, ever.</p>}
                </div>
                <button type="button" disabled={busyPlan !== ""}
                  onClick={() => choosePlan(plan)}
                  className={`mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition disabled:cursor-wait disabled:opacity-60 ${isCurrent ? "border border-line bg-canvas text-slate-500" : featured ? "bg-gradient-to-r from-blue to-teal text-white shadow-md shadow-blue/15 hover:brightness-105" : "bg-navy text-white hover:bg-blue"}`}>
                  {busyPlan === plan.code ? "Working…" : isCurrent ? "Current plan" : plan.code === "free" ? "Downgrade to Free" : current?.subscription ? "Change plan" : `Choose ${plan.name}`}
                  {!isCurrent && <ArrowRight size={14} />}
                </button>
                <div className="my-5 border-t border-line" />
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">Included</p>
                <ul className="mt-3 flex-1 space-y-3">
                  {planFeatures(plan).map((feature) => <li key={feature} className="flex gap-2.5 text-xs leading-5 text-slate-600"><Check size={15} className="mt-0.5 shrink-0 text-teal-600" />{feature}</li>)}
                </ul>
                {isCurrent && <p className="mt-4 rounded-lg bg-teal/5 px-3 py-2 text-[10px] font-semibold text-teal-800">Your workspace is on this plan.</p>}
              </article>
            );
          })}
        </div>
      )}

      <section className="mt-8 grid gap-4 rounded-2xl border border-line bg-white p-5 shadow-soft md:grid-cols-3">
        <div className="flex gap-3"><CircleHelp size={17} className="mt-0.5 shrink-0 text-blue" /><p className="text-xs leading-5 text-slate-600"><strong className="text-navy">Payments are secure.</strong> Razorpay Checkout handles payment details; GrowthPilot never stores card numbers or CVVs.</p></div>
        <p className="text-xs leading-5 text-slate-600"><strong className="text-navy">Change plans any time.</strong> Upgrades are sent to Razorpay; downgrades and cancellations take effect at the current cycle end.</p>
        <p className="text-xs leading-5 text-slate-600"><strong className="text-navy">Need account details?</strong> Manage your plan, payment history, and invoices in <Link to="/billing" className="font-bold text-blue hover:underline">subscription settings</Link>.</p>
      </section>
    </div>
  );
}

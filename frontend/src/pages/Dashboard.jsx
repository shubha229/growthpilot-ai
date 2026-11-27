import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, FileText, Megaphone,
  PenLine, Sparkles, Target, Users,
} from "lucide-react";
import api from "../services/api";

const blankOverview = { campaigns: [], content: [], audience: [], activities: [] };
const ActivityChart = lazy(() => import("../components/ActivityChart"));

function MetricCard({ label, value, caption, icon: Icon, tone }) {
  return (
    <article className="card-lift rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="mt-3 font-display text-3xl font-extrabold tracking-tight text-navy">{value}</p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon size={18} /></span>
      </div>
      <p className="mt-4 border-t border-line pt-3 text-[11px] text-slate-500">{caption}</p>
    </article>
  );
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function Dashboard() {
  const [business, setBusiness] = useState(null);
  const [overview, setOverview] = useState(blankOverview);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [canGetRecommendations, setCanGetRecommendations] = useState(false);
  const [recommendation, setRecommendation] = useState(null);
  const [recommendationLoading, setRecommendationLoading] = useState(false);
  const [recommendationError, setRecommendationError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [{ data: profile }, { data: subscription }] = await Promise.all([
          api.get("/business", { signal: controller.signal }),
          api.get("/subscriptions/current", { signal: controller.signal }),
        ]);
        if (controller.signal.aborted) return;
        setBusiness(profile);
        const hasRecommendations = Boolean(subscription.plan?.features?.ai_recommendations);
        setCanGetRecommendations(hasRecommendations);
        if (profile) {
          const [campaigns, content, audience, activities, analyses] = await Promise.all([
            api.get("/campaigns", { signal: controller.signal }),
            api.get("/content", { signal: controller.signal }),
            subscription.plan?.features?.advanced_audience_insights
              ? api.get("/audience", { signal: controller.signal })
              : Promise.resolve({ data: [] }),
            api.get("/activities", { signal: controller.signal }),
            hasRecommendations
              ? api.get("/analysis", { signal: controller.signal })
              : Promise.resolve({ data: [] }),
          ]);
          if (controller.signal.aborted) return;
          setOverview({
            campaigns: campaigns.data,
            content: content.data,
            audience: audience.data,
            activities: activities.data,
          });
          setRecommendation(analyses.data[0]?.report || null);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load your growth overview.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const chartData = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() + index);
      return {
        day: new Intl.DateTimeFormat("en", { weekday: "short" }).format(date),
        count: overview.activities.filter((item) => item.date === dateKey(date)).length,
      };
    });
  }, [overview.activities]);

  const upcoming = useMemo(() => {
    const today = dateKey(new Date());
    return overview.activities.filter((item) => item.date >= today).slice(0, 4);
  }, [overview.activities]);

  const nextActions = [
    !overview.campaigns.length && { title: "Build your first campaign", detail: "Turn a business goal into a practical plan.", to: "/campaigns", icon: Megaphone },
    !overview.content.length && { title: "Create a piece of content", detail: "Draft on-brand copy for your next post.", to: "/content", icon: FileText },
    !upcoming.length && { title: "Plan your marketing week", detail: "Add a date to your next marketing activity.", to: "/calendar", icon: CalendarDays },
    overview.audience.length && { title: "Review your audience segments", detail: "Explore the customer groups in your profile.", to: "/audience", icon: Users },
  ].filter(Boolean).slice(0, 3);

  const generateRecommendation = async () => {
    setRecommendationLoading(true);
    setRecommendationError("");
    try {
      const { data } = await api.post("/analysis", { focus: "AI marketing recommendations" });
      setRecommendation(data.report);
    } catch (err) {
      setRecommendationError(err.response?.data?.detail?.message || err.response?.data?.detail || "Unable to generate recommendations right now.");
    } finally {
      setRecommendationLoading(false);
    }
  };

  const recommendationItems = recommendation?.suggested_next_steps?.length
    ? recommendation.suggested_next_steps
    : recommendation?.recommended_strategies || [];

  if (loading) {
    return <div className="animate-pulse space-y-6"><div className="h-52 rounded-3xl bg-slate-200" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-32 rounded-2xl bg-slate-200" />)}</div><div className="h-72 rounded-2xl bg-slate-200" /></div>;
  }

  if (error) return <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{error}</div>;

  if (!business) {
    return (
      <section className="ai-gradient ai-glow relative overflow-hidden rounded-[28px] px-6 py-12 text-white shadow-floating sm:px-12 sm:py-16">
        <div className="soft-grid absolute inset-0 opacity-30" />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-teal-100"><Sparkles size={13} /> YOUR GROWTH WORKSPACE</span>
          <h1 className="font-display mt-6 text-3xl font-extrabold leading-tight tracking-[-0.04em] sm:text-5xl">Let&apos;s grow your business, <span className="text-teal-300">with intention.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">Start with a few details about your business. GrowthPilot will turn them into practical marketing plans and ideas.</p>
          <button onClick={() => navigate("/onboarding")} className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-navy shadow-lg hover:bg-teal-50">Build your business profile <ArrowRight size={17} /></button>
        </div>
      </section>
    );
  }

  const todayLabel = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  const activityCount = overview.activities.filter((item) => item.date >= dateKey(new Date())).length;

  return (
    <div className="space-y-7">
      <section className="ai-gradient ai-glow relative overflow-hidden rounded-[26px] px-6 py-7 text-white shadow-soft sm:px-8 sm:py-8">
        <div className="soft-grid absolute inset-0 opacity-25" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-teal-200">{todayLabel}</p>
            <h1 className="font-display mt-3 text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">Good to see you, {business.name}.</h1>
            <p className="mt-2 text-sm leading-6 text-slate-300">Here&apos;s your growth workspace at a glance. Small steps, done consistently, add up.</p>
          </div>
          <button onClick={() => navigate("/analysis")} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-navy shadow-lg transition hover:bg-teal-50"><Sparkles size={16} className="text-blue" /> View business insights <ArrowRight size={15} /></button>
        </div>
      </section>

      <section aria-label="Growth metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Campaigns" value={overview.campaigns.length} caption={`${overview.campaigns.filter((item) => item.status !== "Archived").length} active or planned`} icon={Megaphone} tone="bg-blue/10 text-blue" />
        <MetricCard label="Content created" value={overview.content.length} caption="Saved pieces in your studio" icon={FileText} tone="bg-teal/10 text-teal-700" />
        <MetricCard label="Audience segments" value={overview.audience.length} caption="Customer groups to explore" icon={Users} tone="bg-violet-50 text-violet-600" />
        <MetricCard label="Upcoming activities" value={activityCount} caption="Planned on your marketing calendar" icon={CalendarDays} tone="bg-amber-50 text-amber-600" />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
        <article className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Your activity</p><h2 className="font-display mt-1 text-lg font-extrabold tracking-tight text-navy">Marketing plan, next 7 days</h2></div>
            <button onClick={() => navigate("/calendar")} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-blue hover:bg-blue/5">Open calendar <ArrowRight size={14} /></button>
          </div>
          {overview.activities.length ? (
            <div className="mt-6 h-[230px] w-full">
              <Suspense fallback={<div className="h-full animate-pulse rounded-xl bg-canvas" />}><ActivityChart data={chartData} /></Suspense>
            </div>
          ) : (
            <div className="mt-6 flex h-[230px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/70 px-4 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-400 shadow-soft"><CalendarDays size={18} /></span>
              <p className="mt-3 text-sm font-semibold text-slate-700">Your activity will take shape here</p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">Add items to your marketing calendar to see your upcoming plan.</p>
              <button onClick={() => navigate("/calendar")} className="mt-3 text-xs font-bold text-blue hover:underline">Plan an activity</button>
            </div>
          )}
          <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs"><span className="text-slate-500">Scheduled activity count</span><span className="font-bold text-navy">{overview.activities.length} total</span></div>
        </article>

        <article className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Stay in motion</p><h2 className="font-display mt-1 text-lg font-extrabold tracking-tight text-navy">Next best actions</h2></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal/10 text-teal-700"><Target size={17} /></span></div>
          <div className="mt-4 space-y-2">
            {canGetRecommendations && recommendationItems.length ? recommendationItems.slice(0, 3).map((item, index) => (
              <button key={`${item.title}-${index}`} onClick={() => navigate("/analysis")} className="group flex w-full items-start gap-3 rounded-xl border border-transparent p-3 text-left transition hover:border-line hover:bg-canvas">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal/10 text-teal-700"><Sparkles size={15} /></span>
                <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-navy">{item.title}</span><span className="mt-1 block text-[11px] leading-5 text-slate-500">{item.explanation || item.detail}</span></span>
                <ArrowRight size={14} className="mt-1 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue" />
              </button>
            )) : canGetRecommendations ? (
              <div className="rounded-xl bg-teal/5 px-4 py-5">
                <p className="text-sm font-bold text-navy">Get a tailored growth nudge</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">Ask GrowthPilot to turn your business profile into practical next steps.</p>
                <button disabled={recommendationLoading} onClick={generateRecommendation} className="mt-3 rounded-lg bg-navy px-3 py-2 text-xs font-bold text-white disabled:opacity-60">
                  {recommendationLoading ? "Generating..." : "Generate recommendations"}
                </button>
                {recommendationError && <p role="alert" className="mt-2 text-xs text-rose-700">{recommendationError}</p>}
              </div>
            ) : nextActions.map(({ title, detail, to, icon: Icon }, index) => (
              <button key={title} onClick={() => navigate(to)} className="group flex w-full items-start gap-3 rounded-xl border border-transparent p-3 text-left transition hover:border-line hover:bg-canvas">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${index === 0 ? "bg-blue/10 text-blue" : "bg-slate-100 text-slate-600"}`}><Icon size={15} /></span>
                <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-navy">{title}</span><span className="mt-1 block text-[11px] leading-5 text-slate-500">{detail}</span></span>
                <ArrowRight size={14} className="mt-1 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue" />
              </button>
            ))}
            {!canGetRecommendations && !nextActions.length && <div className="rounded-xl bg-teal/5 px-4 py-5"><p className="text-sm font-bold text-navy">You&apos;re building a steady rhythm.</p><p className="mt-1 text-xs leading-5 text-slate-500">Your core growth tools are in use. Explore analytics to review your business profile.</p><button onClick={() => navigate("/analysis")} className="mt-3 text-xs font-bold text-blue">Open analytics <ArrowRight className="ml-1 inline" size={13} /></button></div>}
          </div>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
        <article className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Coming up</p><h2 className="font-display mt-1 text-lg font-extrabold tracking-tight text-navy">Recent activities</h2></div><button onClick={() => navigate("/calendar")} className="text-xs font-bold text-blue hover:underline">View calendar</button></div>
          {upcoming.length ? <div className="mt-4 divide-y divide-line">{upcoming.map((item) => <div key={item.id} className="flex items-center gap-3 py-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue/5 text-blue"><CalendarDays size={16} /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-navy">{item.title}</span><span className="mt-1 block text-[11px] text-slate-500">{item.category} · {new Date(`${item.date}T12:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" })}</span></span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${item.status === "Completed" ? "bg-teal/10 text-teal-700" : "bg-blue/5 text-blue"}`}>{item.status}</span></div>)}</div> : <div className="mt-4 rounded-xl bg-canvas px-4 py-8 text-center"><CheckCircle2 size={20} className="mx-auto text-slate-300" /><p className="mt-2 text-xs font-semibold text-slate-600">Nothing scheduled just yet</p><p className="mt-1 text-[11px] text-slate-500">Your planned activities will show up here.</p></div>}
        </article>
        <article className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Jump back in</p><h2 className="font-display mt-1 text-lg font-extrabold tracking-tight text-navy">Quick actions</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[[PenLine, "Create content", "/content", "bg-teal/10 text-teal-700"], [Megaphone, "New campaign", "/campaigns", "bg-blue/10 text-blue"], [Users, "Explore audience", "/audience", "bg-violet-50 text-violet-600"], [CalendarDays, "Plan activity", "/calendar", "bg-amber-50 text-amber-600"]].map(([Icon, label, route, tone]) => <button key={route} onClick={() => navigate(route)} className="group rounded-xl border border-line p-3 text-left hover:border-blue/25 hover:bg-canvas"><span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}><Icon size={15} /></span><span className="mt-3 block text-[11px] font-bold leading-4 text-navy">{label}</span><span className="mt-2 flex items-center text-[10px] font-semibold text-slate-400 group-hover:text-blue">Get started <ArrowUpRight size={12} className="ml-1" /></span></button>)}
          </div>
        </article>
      </section>
    </div>
  );
}

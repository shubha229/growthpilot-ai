import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, Lightbulb, Sparkles, Target, Trash2 } from "lucide-react";
import api from "../services/api";
import PageHeader from "../components/PageHeader";

export default function Analysis() {
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [focus, setFocus] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get("/analysis", { signal: controller.signal });
        setItems(data);
        setSelected((current) => current || data[0] || null);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load your analysis history.");
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/analysis", { focus: focus || null });
      setItems((current) => [data, ...current]);
      setSelected(data);
      setFocus("");
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to generate an analysis.");
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id) => {
    setError("");
    try {
      await api.delete(`/analysis/${id}`);
      const next = items.filter((item) => item.id !== id);
      setItems(next);
      if (selected?.id === id) setSelected(next[0] || null);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to remove this analysis.");
    }
  };

  const report = selected?.report;
  const sections = report ? [
    ["Strengths", report.strengths],
    ["Marketing challenges", report.marketing_challenges],
    ["Growth opportunities", report.growth_opportunities],
    ["Recommended strategies", report.recommended_strategies],
    ["Promotional ideas", report.promotional_ideas],
    ["Customer engagement", report.customer_engagement],
    ["Suggested next steps", report.suggested_next_steps],
  ] : [];

  return (
    <div>
      <PageHeader eyebrow="Turn insight into action" title="Business analytics" description="Explore practical, AI-assisted ideas grounded in your business profile." />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}
      <section className="ai-gradient ai-glow relative mb-5 overflow-hidden rounded-2xl px-5 py-5 text-white shadow-soft sm:px-7">
        <div className="soft-grid absolute inset-0 opacity-20" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl"><span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-teal-200"><Sparkles size={13} /> GrowthPilot intelligence</span><h2 className="font-display mt-2 text-lg font-extrabold">A fresh perspective on your next move</h2><p className="mt-1 text-xs leading-5 text-slate-300">Choose a focus area or leave it open for a broader review.</p></div>
          <div className="flex w-full gap-2 md:w-auto"><input value={focus} onChange={(event) => setFocus(event.target.value)} placeholder="e.g. repeat customers" className="min-w-0 flex-1 border-white/15 bg-white/10 px-3.5 py-3 text-xs text-white placeholder:text-slate-300 focus:border-teal md:w-56" /><button onClick={generate} disabled={loading} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-bold text-navy hover:bg-teal-50 disabled:opacity-60"><Sparkles size={14} />{loading ? "Reviewing…" : "Run analysis"}</button></div>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-line bg-white p-3 shadow-soft">
          <div className="flex items-center justify-between px-2 py-2"><div><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Saved reports</p><p className="mt-1 font-display text-sm font-extrabold text-navy">Analysis history</p></div><span className="rounded-lg bg-canvas px-2 py-1 text-[10px] font-bold text-slate-500">{items.length}</span></div>
          {items.length ? <div className="mt-2 space-y-1">{items.map((item) => <div key={item.id} className={`group flex items-start gap-2 rounded-xl p-2.5 ${selected?.id === item.id ? "bg-blue/[0.05]" : "hover:bg-canvas"}`}>
            <button onClick={() => setSelected(item)} className="min-w-0 flex-1 text-left"><span className="block truncate text-[11px] font-bold text-navy">{item.title}</span><span className="mt-1 block text-[9px] text-slate-400">{new Date(item.created_at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}</span></button>
            <button onClick={() => remove(item.id)} aria-label={`Delete ${item.title}`} className="rounded-lg p-1.5 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100"><Trash2 size={13} /></button>
          </div>)}</div> : <div className="mt-3 rounded-xl bg-canvas px-3 py-5 text-center"><BarChart3 size={18} className="mx-auto text-slate-300" /><p className="mt-2 text-[10px] font-semibold text-slate-600">No reports yet</p><p className="mt-1 text-[9px] leading-4 text-slate-400">Your generated insights will be saved here.</p></div>}
        </aside>

        <section className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-7">
          {report ? <>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
              <div><p className="text-[9px] font-bold uppercase tracking-[0.15em] text-blue">Business overview</p><h2 className="font-display mt-1 text-xl font-extrabold tracking-tight text-navy">{selected.title}</h2><p className="mt-1 text-xs text-slate-500">A practical snapshot to help guide your next decisions.</p></div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue/10 text-blue"><Lightbulb size={18} /></span>
            </div>
            {report.disclaimer && <p className="mt-4 rounded-xl border border-amber-100 bg-amber-50/70 px-3.5 py-2.5 text-[10px] leading-5 text-amber-800">{report.disclaimer}</p>}
            <div className="mt-5 rounded-xl bg-gradient-to-r from-blue/[0.04] to-teal/[0.06] p-4"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-blue">The big picture</p><p className="mt-2 text-sm leading-6 text-slate-700">{report.business_overview}</p></div>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {sections.map(([title, values], index) => <article key={title} className="rounded-xl border border-line p-4 transition hover:border-blue/20 hover:bg-canvas/40">
                <h3 className="flex items-center gap-2 text-xs font-extrabold text-navy"><span className={`flex h-6 w-6 items-center justify-center rounded-lg ${index % 2 ? "bg-teal/10 text-teal-700" : "bg-blue/10 text-blue"}`}><Target size={13} /></span>{title}</h3>
                <div className="mt-3 space-y-3">{(values || []).map((value, valueIndex) => <div key={`${title}-${valueIndex}`} className="border-l-2 border-blue/15 pl-3 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-slate-800">{typeof value === "string" ? value : value.title}</b>{value.priority && <span className="rounded-full bg-canvas px-2 py-0.5 text-[9px] font-bold text-slate-500">{value.priority}</span>}</div>
                  {value.explanation && <p className="mt-1.5 leading-5 text-slate-500">{value.explanation}</p>}
                  {value.next_steps && <ul className="mt-2 space-y-1">{value.next_steps.map((nextStep) => <li key={nextStep} className="flex items-start gap-1.5 text-slate-500"><ArrowRight size={11} className="mt-0.5 shrink-0 text-teal" />{nextStep}</li>)}</ul>}
                </div>)}</div>
              </article>)}
            </div>
          </> : <div className="flex min-h-[420px] flex-col items-center justify-center px-5 py-12 text-center">
            <span className="ai-gradient flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-blue/15"><Sparkles size={22} /></span>
            <h2 className="font-display mt-5 text-lg font-extrabold text-navy">Your next insight starts with a question</h2>
            <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">Run an analysis to surface strengths, challenges, and useful next steps from your business profile.</p>
            <button onClick={generate} disabled={loading} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-3 text-xs font-bold text-white hover:bg-blue disabled:opacity-60"><Sparkles size={14} />{loading ? "Reviewing…" : "Generate first analysis"}</button>
          </div>}
        </section>
      </div>
    </div>
  );
}

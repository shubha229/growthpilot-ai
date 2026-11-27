import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, CalendarDays, Copy, Megaphone, Plus, Search, Sparkles, Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import PageHeader from "../components/PageHeader";

const blank = {
  name: "", objective: "", product_or_service: "", target_segment: "", location: "",
  duration: "", budget_range: "", preferred_language: "English", campaign_type: "Social media",
};

const statusStyles = {
  Draft: "bg-slate-100 text-slate-600",
  Planned: "bg-blue/10 text-blue",
  "In Progress": "bg-amber-50 text-amber-700",
  Completed: "bg-teal/10 text-teal-800",
  Archived: "bg-slate-100 text-slate-400",
};

function CampaignForm({ form, update, loading, onSubmit }) {
  return (
    <form onSubmit={onSubmit} className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue/10 text-blue"><Sparkles size={17} /></span>
        <div><h2 className="font-display text-sm font-extrabold text-navy">Campaign brief</h2><p className="mt-0.5 text-[10px] text-slate-500">A few details to shape the plan.</p></div>
      </div>
      <div className="space-y-3.5 p-5">
        {[
          ["name", "Campaign name", true],
          ["objective", "What do you want to achieve?", true],
          ["product_or_service", "Product or service", true],
          ["target_segment", "Who do you want to reach?", true],
          ["location", "Location", false],
          ["duration", "Campaign duration", false],
          ["budget_range", "Budget range", false],
        ].map(([key, label, required]) => (
          <label key={key} className="block text-[11px] font-bold text-slate-600">{label}
            <input required={required} value={form[key]} onChange={(event) => update(key, event.target.value)} placeholder={key === "duration" ? "e.g. 2 weeks" : key === "budget_range" ? "e.g. $200–$500" : ""} className="mt-1.5 w-full px-3 py-2.5 text-xs font-normal" />
          </label>
        ))}
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-[11px] font-bold text-slate-600">Campaign type
            <select value={form.campaign_type} onChange={(event) => update("campaign_type", event.target.value)} className="mt-1.5 w-full px-2.5 py-2.5 text-[11px] font-medium"><option>Social media</option><option>In-store promotion</option><option>Content campaign</option><option>Customer retention</option><option>Product launch</option></select>
          </label>
          <label className="block text-[11px] font-bold text-slate-600">Language
            <select value={form.preferred_language} onChange={(event) => update("preferred_language", event.target.value)} className="mt-1.5 w-full px-2.5 py-2.5 text-[11px] font-medium"><option>English</option><option>Kannada</option><option>Hindi</option></select>
          </label>
        </div>
        <button disabled={loading} className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-xs font-bold text-white shadow-md shadow-navy/10 hover:bg-blue disabled:opacity-60"><Sparkles size={15} />{loading ? "Building your campaign…" : "Generate campaign plan"}</button>
        <p className="text-center text-[10px] leading-4 text-slate-400">Plans are saved as drafts. Nothing is published automatically.</p>
      </div>
    </form>
  );
}

export default function Campaigns() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get("/campaigns", { signal: controller.signal });
        setItems(data);
        setSelected((current) => current || data[0] || null);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load campaigns.");
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const visibleItems = useMemo(() => items.filter((item) => {
    const matchesText = `${item.name} ${item.objective} ${item.campaign_type}`.toLowerCase().includes(query.toLowerCase());
    return matchesText && (filter === "All" || item.status === filter);
  }), [filter, items, query]);

  const generate = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/campaigns", form);
      setItems((current) => [data, ...current]);
      setSelected(data);
      setForm(blank);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to generate campaign.");
    } finally {
      setLoading(false);
    }
  };

  const changeStatus = async (id, status) => {
    setError("");
    try {
      const { data } = await api.patch(`/campaigns/${id}`, { status });
      setItems((current) => current.map((item) => item.id === id ? data : item));
      setSelected(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to update campaign status.");
    }
  };

  const duplicate = async (id) => {
    setError("");
    try {
      const { data } = await api.post(`/campaigns/${id}/duplicate`);
      setItems((current) => [data, ...current]);
      setSelected(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to duplicate campaign.");
    }
  };

  const remove = async (id) => {
    setError("");
    try {
      await api.delete(`/campaigns/${id}`);
      const next = items.filter((item) => item.id !== id);
      setItems(next);
      if (selected?.id === id) setSelected(next[0] || null);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete campaign.");
    }
  };

  const activeCount = items.filter((item) => ["Planned", "In Progress"].includes(item.status)).length;
  const completeCount = items.filter((item) => item.status === "Completed").length;
  const filters = ["All", "Draft", "Planned", "In Progress", "Completed"];

  return (
    <div>
      <PageHeader eyebrow="Turn goals into action" title="Marketing campaigns" description="Build practical campaign plans, keep an eye on progress, and make your next move with confidence." actions={<span className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600"><Megaphone size={15} className="text-blue" />{items.length} total</span>} />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[[items.length, "Campaigns created", "bg-blue/10 text-blue"], [activeCount, "In motion", "bg-amber-50 text-amber-700"], [completeCount, "Completed", "bg-teal/10 text-teal-800"]].map(([value, label, tone]) => <div key={label} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-soft"><span className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold ${tone}`}>{value}</span><span className="text-xs font-semibold text-slate-600">{label}</span></div>)}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(320px,0.78fr)_minmax(0,1.35fr)]">
        <CampaignForm form={form} update={update} loading={loading} onSubmit={generate} />
        <section className="min-w-0">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Your workspace</p><h2 className="font-display mt-1 text-lg font-extrabold tracking-tight text-navy">Campaigns</h2></div>
            <label className="relative block sm:w-56"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search campaigns" aria-label="Search campaigns" className="w-full py-2 pl-9 pr-3 text-xs" /></label>
          </div>
          <div className="mb-3 flex gap-1 overflow-x-auto pb-1">{filters.map((item) => <button key={item} onClick={() => setFilter(item)} className={`shrink-0 rounded-lg px-3 py-2 text-[10px] font-bold ${filter === item ? "bg-navy text-white" : "text-slate-500 hover:bg-white hover:text-navy"}`}>{item}</button>)}</div>

          {visibleItems.length ? <div className="space-y-3">{visibleItems.map((item) => (
            <article key={item.id} className={`rounded-2xl border bg-white p-4 shadow-soft transition sm:p-5 ${selected?.id === item.id ? "border-blue/40 ring-2 ring-blue/5" : "border-line hover:border-slate-300"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button onClick={() => setSelected(item)} className="min-w-0 flex-1 text-left">
                  <div className="mb-2 flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${statusStyles[item.status] || statusStyles.Draft}`}>{item.status}</span><span className="text-[10px] font-medium text-slate-400">{item.campaign_type}</span></div>
                  <h3 className="font-display truncate text-sm font-extrabold text-navy">{item.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.objective}</p>
                </button>
                <div className="flex items-center gap-1.5">
                  <select aria-label={`Status for ${item.name}`} value={item.status} onChange={(event) => changeStatus(item.id, event.target.value)} className="max-w-[120px] rounded-lg border-line px-2 py-2 text-[10px] font-semibold">
                    {["Draft", "Planned", "In Progress", "Completed", "Archived"].map((status) => <option key={status}>{status}</option>)}
                  </select>
                  <button onClick={() => duplicate(item.id)} title="Duplicate campaign" aria-label={`Duplicate ${item.name}`} className="rounded-lg border border-line p-2 text-slate-400 hover:bg-canvas hover:text-blue"><Copy size={14} /></button>
                  <button onClick={() => remove(item.id)} title="Delete campaign" aria-label={`Delete ${item.name}`} className="rounded-lg border border-line p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button>
                </div>
              </div>
              {selected?.id === item.id && <div className="mt-4 border-t border-line pt-4">
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ["Audience", item.target_segment],
                    ["Offer", item.product_or_service],
                    ["Location", item.location || "Not specified"],
                    ["Duration", item.duration || "Not specified"],
                  ].map(([label, value]) => <div key={label} className="rounded-xl bg-canvas/80 p-3"><p className="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">{label}</p><p className="mt-1 text-[11px] font-semibold text-slate-700">{value}</p></div>)}
                </div>
                <div className="mt-3 rounded-xl bg-gradient-to-r from-blue/[0.04] to-teal/[0.07] p-4">
                  <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-blue"><Sparkles size={13} /> Campaign direction</p>
                  <p className="mt-2 text-xs leading-5 text-slate-700">{item.content.marketing_strategy || item.content.advertisement_description}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-white/80 p-3"><p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Message idea</p><p className="mt-1 text-[11px] font-semibold text-navy">{item.content.advertisement_headline}</p></div>
                    <div className="rounded-lg bg-white/80 p-3"><p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Next step</p><p className="mt-1 text-[11px] font-semibold text-navy">{item.content.call_to_action}</p></div>
                  </div>
                </div>
                <button onClick={() => navigate("/calendar")} className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500 hover:text-blue"><CalendarDays size={13} /> Plan supporting activities <ArrowRight size={12} /></button>
              </div>}
            </article>
          ))}</div> : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue/10 text-blue"><Megaphone size={21} /></span>
              <h3 className="font-display mt-4 text-sm font-extrabold text-navy">{items.length ? "No campaigns match this view" : "Your next big idea starts here"}</h3>
              <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-slate-500">{items.length ? "Try another filter or search term." : "Describe your goal and GrowthPilot will help you create a campaign plan."}</p>
              {items.length > 0 && <button onClick={() => { setFilter("All"); setQuery(""); }} className="mt-3 text-xs font-bold text-blue">Clear filters</button>}
              {!items.length && <span className="mt-4 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400"><Plus size={12} /> Start with the brief</span>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { ArrowUpRight, MessageCircle, Plus, Sparkles, Target, Users } from "lucide-react";
import api from "../services/api";
import PageHeader from "../components/PageHeader";

const accents = [
  "from-blue/10 to-blue/0 text-blue",
  "from-teal/15 to-teal/0 text-teal-700",
  "from-violet-100 to-violet-50 text-violet-600",
  "from-amber-100 to-amber-50 text-amber-700",
  "from-rose-100 to-rose-50 text-rose-600",
];

export default function Audience() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get("/audience", { signal: controller.signal });
        setItems(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load audience insights.");
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/audience");
      setItems(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to suggest audiences.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Know who you are growing for" title="Audience insights" description="Explore the customer groups in your business profile and find a more thoughtful way to reach them." actions={<button onClick={generate} disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-3 text-xs font-bold text-white hover:bg-blue disabled:opacity-60"><Sparkles size={15} />{loading ? "Finding segments…" : items.length ? "Refresh insights" : "Find my audience"}</button>} />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-soft sm:px-5">
        <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue/10 text-blue"><Users size={17} /></span><span><span className="block text-xs font-bold text-navy">Customer segments</span><span className="mt-1 block text-[10px] text-slate-500">Profile-based ideas, ready to refine with your local knowledge.</span></span></div>
        <span className="rounded-full bg-canvas px-3 py-1.5 text-[10px] font-bold text-slate-500">{items.length} {items.length === 1 ? "segment" : "segments"}</span>
      </div>

      {items.length ? <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {items.map((item, index) => <article key={item.id} className="card-lift overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
          <div className="flex items-start gap-3 p-5 pb-4">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${accents[index % accents.length]}`}><Users size={19} /></span>
            <div className="min-w-0 flex-1"><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-slate-400">Audience {String(index + 1).padStart(2, "0")}</p><h2 className="font-display mt-1 text-sm font-extrabold text-navy">{item.name}</h2></div>
            <button title="Explore this segment" aria-label={`Explore ${item.name}`} onClick={() => document.getElementById(`segment-${item.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="rounded-lg p-2 text-slate-300 hover:bg-canvas hover:text-blue"><ArrowUpRight size={15} /></button>
          </div>
          <p className="px-5 text-xs leading-5 text-slate-500">{item.description}</p>
          <div id={`segment-${item.id}`} className="mt-4 space-y-3 border-t border-line bg-canvas/50 p-5">
            <div className="flex gap-2.5"><span className="mt-0.5 text-blue"><Target size={14} /></span><div><p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">What they value</p><p className="mt-1 text-[11px] leading-5 text-slate-700">{item.needs}</p></div></div>
            <div className="flex gap-2.5"><span className="mt-0.5 text-teal-700"><MessageCircle size={14} /></span><div><p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">A message to try</p><p className="mt-1 text-[11px] leading-5 text-slate-700">{item.messaging}</p></div></div>
            <div className="flex gap-2.5"><span className="mt-0.5 text-violet-500"><Sparkles size={14} /></span><div><p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Content direction</p><p className="mt-1 text-[11px] leading-5 text-slate-700">{item.suitable_content}</p></div></div>
          </div>
        </article>)}
      </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
        <span className="ai-gradient mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white"><Users size={23} /></span>
        <h2 className="font-display mt-4 text-base font-extrabold text-navy">Find the people who make your business grow</h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-slate-500">Generate profile-based audience segments, with practical needs and messaging ideas you can adapt.</p>
        <button onClick={generate} disabled={loading} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue px-4 py-3 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"><Plus size={15} />{loading ? "Finding segments…" : "Generate audience insights"}</button>
      </div>}
    </div>
  );
}

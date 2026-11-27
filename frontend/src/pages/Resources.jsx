import { useEffect, useMemo, useState } from "react";
import { BookOpen, FileText, Search, Sparkles, Trash2 } from "lucide-react";
import api from "../services/api";
import PageHeader from "../components/PageHeader";

function getPreview(data) {
  if (!data) return "Saved for your next planning session.";
  if (typeof data === "string") return data;
  return data.body || data.content?.marketing_strategy || data.report?.business_overview || data.objective || "Saved for your next planning session.";
}

export default function Resources() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get("/resources", { signal: controller.signal });
        if (!controller.signal.aborted) {
          setItems(data);
          setSelected(data[0] || null);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load saved resources.");
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => items.filter((item) => `${item.title} ${item.category}`.toLowerCase().includes(search.toLowerCase())), [items, search]);

  const remove = async (id) => {
    setError("");
    try {
      await api.delete(`/resources/${id}`);
      const next = items.filter((item) => item.id !== id);
      setItems(next);
      if (selected?.id === id) setSelected(next[0] || null);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete this resource.");
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Keep useful ideas close" title="Resource library" description="A home for the content, plans, and ideas you want to come back to." actions={<span className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600">{items.length} saved</span>} />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <section>
          <label className="relative mb-4 block"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by title or category" aria-label="Search resources" className="w-full py-3 pl-10 pr-3 text-xs sm:max-w-sm" /></label>
          {filtered.length ? <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((item) => <article key={item.id} className={`card-lift rounded-2xl border bg-white p-4 shadow-soft ${selected?.id === item.id ? "border-blue/40 ring-2 ring-blue/5" : "border-line"}`}>
              <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue/10 to-teal/10 text-blue"><FileText size={17} /></span><button onClick={() => remove(item.id)} aria-label={`Delete ${item.title}`} className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button></div>
              <button onClick={() => setSelected(item)} aria-pressed={selected?.id === item.id} className="mt-4 w-full text-left">
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-teal-700">{item.category}</p><h2 className="font-display mt-1 truncate text-sm font-extrabold text-navy">{item.title}</h2><p className="mt-2 line-clamp-2 text-[10px] leading-5 text-slate-500">{getPreview(item.data)}</p><p className="mt-3 text-[9px] text-slate-400">{item.created_at ? new Date(item.created_at).toLocaleDateString() : "Saved resource"}</p>
              </button>
            </article>)}
          </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-slate-400"><BookOpen size={20} /></span><h2 className="font-display mt-4 text-sm font-extrabold text-navy">{items.length ? "No resources found" : "A little space for your best ideas"}</h2><p className="mt-2 text-[11px] leading-5 text-slate-500">{items.length ? "Try a different title or category." : "Save generated content or strategies and they will be collected here."}</p></div>}
        </section>
        <aside className="sticky top-[96px] rounded-2xl border border-line bg-white p-5 shadow-soft">
          <div className="flex items-center gap-3 border-b border-line pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal/10 text-teal-700"><Sparkles size={16} /></span><div><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Quick view</p><h2 className="font-display mt-0.5 text-xs font-extrabold text-navy">{selected?.title || "Choose a resource"}</h2></div></div>
          {selected ? <><span className="mt-4 inline-flex rounded-full bg-blue/5 px-2.5 py-1 text-[9px] font-bold text-blue">{selected.category}</span><p className="mt-4 whitespace-pre-wrap text-xs leading-6 text-slate-600">{getPreview(selected.data)}</p><p className="mt-5 text-[9px] leading-4 text-slate-400">Saved items stay in your private workspace.</p></> : <p className="mt-4 text-[11px] leading-5 text-slate-500">Select a card to preview the saved idea.</p>}
        </aside>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, Clock3, Plus, Trash2 } from "lucide-react";
import api from "../services/api";
import PageHeader from "../components/PageHeader";

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function weekDates() {
  const today = new Date();
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return date;
  });
}

const categories = ["Social media", "Product launch", "Seasonal promotion", "Festival campaign", "Special offer", "Campaign deadline"];

export default function Calendar() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: "", category: "Social media", date: localDateKey(new Date()), status: "Planned", notes: "" });
  const [selectedDate, setSelectedDate] = useState(localDateKey(new Date()));
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get("/activities", { signal: controller.signal });
        if (!controller.signal.aborted) setItems(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load marketing activities.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, []);

  const days = useMemo(() => weekDates(), []);
  const filteredItems = showAll ? items : items.filter((item) => item.date === selectedDate);
  const upcomingCount = items.filter((item) => item.date >= localDateKey(new Date()) && item.status !== "Completed").length;
  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post("/activities", form);
      setItems((current) => [...current, data].sort((a, b) => a.date.localeCompare(b.date)));
      setSelectedDate(data.date);
      setForm((current) => ({ ...current, title: "", notes: "" }));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to add this activity.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    setError("");
    try {
      await api.delete(`/activities/${id}`);
      setItems((current) => current.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to remove this activity.");
    }
  };

  const updateStatus = async (id, status) => {
    setError("");
    try {
      const { data } = await api.patch(`/activities/${id}`, { status });
      setItems((current) => current.map((item) => item.id === id ? data : item));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to update activity status.");
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Small plans, steady momentum" title="Marketing calendar" description="Make your marketing feel manageable. Add the next activity and build a rhythm that works for your business." actions={<span className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600"><CalendarDays size={15} className="text-blue" />{upcomingCount} upcoming</span>} />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      <section className="mb-5 rounded-2xl border border-line bg-white p-4 shadow-soft sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Your week</p><h2 className="font-display mt-1 text-sm font-extrabold text-navy">Choose a day to plan</h2></div><div className="flex items-center gap-3"><span className="text-[10px] text-slate-400">{items.length} {items.length === 1 ? "activity" : "activities"} total</span><button onClick={() => setShowAll((current) => !current)} className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${showAll ? "bg-navy text-white" : "text-blue hover:bg-blue/5"}`}>{showAll ? "Show this week" : "All activities"}</button></div></div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{days.map((date) => {
          const key = localDateKey(date);
          const count = items.filter((item) => item.date === key).length;
          const active = selectedDate === key;
          return <button key={key} onClick={() => { setSelectedDate(key); setShowAll(false); }} className={`rounded-xl border px-2 py-3 text-center transition ${active && !showAll ? "border-blue bg-blue text-white shadow-md shadow-blue/15" : "border-line bg-white text-slate-600 hover:bg-canvas"}`}>
            <span className={`block text-[9px] font-semibold ${active ? "text-blue-100" : "text-slate-400"}`}>{new Intl.DateTimeFormat("en", { weekday: "short" }).format(date)}</span>
            <span className="font-display mt-1 block text-base font-extrabold">{date.getDate()}</span>
            <span className={`mx-auto mt-1.5 block h-1 w-1 rounded-full ${count ? active ? "bg-white" : "bg-teal" : "bg-transparent"}`} />
          </button>;
        })}</div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(300px,0.75fr)_minmax(0,1.35fr)]">
        <form onSubmit={submit} className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
          <div className="flex items-center gap-3 border-b border-line px-5 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal/10 text-teal-700"><Plus size={17} /></span><div><h2 className="font-display text-sm font-extrabold text-navy">Add an activity</h2><p className="mt-0.5 text-[10px] text-slate-500">A small step goes a long way.</p></div></div>
          <div className="space-y-3.5 p-5">
            <label className="block text-[11px] font-bold text-slate-600">Activity name<input required minLength={2} value={form.title} onChange={(event) => updateForm("title", event.target.value)} placeholder="e.g. Share a customer story" className="mt-1.5 w-full px-3.5 py-2.5 text-xs font-normal" /></label>
            <label className="block text-[11px] font-bold text-slate-600">Activity type<select value={form.category} onChange={(event) => updateForm("category", event.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-xs font-medium">{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
            <label className="block text-[11px] font-bold text-slate-600">Planned date<input type="date" required value={form.date} onChange={(event) => updateForm("date", event.target.value)} className="mt-1.5 w-full px-3.5 py-2.5 text-xs font-medium" /></label>
            <label className="block text-[11px] font-bold text-slate-600">Notes<textarea value={form.notes} onChange={(event) => updateForm("notes", event.target.value)} placeholder="Add helpful details or a reminder…" rows={3} className="mt-1.5 w-full px-3.5 py-2.5 text-xs font-normal" /></label>
            <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-xs font-bold text-white hover:bg-blue disabled:opacity-60"><Plus size={14} />{saving ? "Saving activity…" : "Add to calendar"}</button>
          </div>
        </form>

        <section className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4"><div><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">{showAll ? "Full schedule" : "Selected day"}</p><h2 className="font-display mt-1 text-base font-extrabold text-navy">{showAll ? "All marketing activities" : new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date(`${selectedDate}T12:00:00`))}</h2></div><span className="rounded-full bg-canvas px-2.5 py-1 text-[9px] font-bold text-slate-500">{filteredItems.length} planned</span></div>
          {loading ? <div className="animate-pulse space-y-3 py-5">{[1, 2, 3].map((item) => <div key={item} className="h-16 rounded-xl bg-slate-100" />)}</div> : filteredItems.length ? <div className="mt-2 divide-y divide-line">{filteredItems.map((item) => <article key={item.id} className="flex flex-wrap items-start gap-3 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue/5 text-blue"><Clock3 size={16} /></span>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-xs font-bold text-navy">{item.title}</h3><span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${item.status === "Completed" ? "bg-teal/10 text-teal-800" : item.status === "In Progress" ? "bg-amber-50 text-amber-700" : "bg-blue/5 text-blue"}`}>{item.status}</span></div><p className="mt-1 text-[10px] text-slate-500">{item.category}{showAll ? ` · ${new Date(`${item.date}T12:00:00`).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}` : ""}</p>{item.notes && <p className="mt-2 text-[11px] leading-5 text-slate-600">{item.notes}</p>}</div>
            <div className="flex items-center gap-1.5"><select aria-label={`Status for ${item.title}`} value={item.status} onChange={(event) => updateStatus(item.id, event.target.value)} className="max-w-[120px] rounded-lg border-line px-2 py-2 text-[10px] font-semibold"><option>Planned</option><option>In Progress</option><option>Completed</option></select><button onClick={() => remove(item.id)} aria-label={`Delete ${item.title}`} className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button></div>
          </article>)}</div> : <div className="flex min-h-[260px] flex-col items-center justify-center py-10 text-center"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-slate-400"><CalendarDays size={20} /></span><h3 className="font-display mt-4 text-sm font-extrabold text-navy">Room for a good idea</h3><p className="mt-1 max-w-xs text-[11px] leading-5 text-slate-500">Nothing planned for this day. Add a task when you&apos;re ready.</p></div>}
        </section>
      </div>
    </div>
  );
}

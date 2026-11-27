import { useEffect, useRef, useState } from "react";
import {
  BriefcaseBusiness, Camera, Check, Copy, Globe2, MessageCircle, PenLine,
  Sparkles, Trash2, WandSparkles,
} from "lucide-react";
import api from "../services/api";
import PageHeader from "../components/PageHeader";

const platforms = [
  { name: "Instagram", detail: "Visual & engaging", icon: Camera },
  { name: "Facebook", detail: "Community-first", icon: MessageCircle },
  { name: "LinkedIn", detail: "Professional", icon: BriefcaseBusiness },
  { name: "Website", detail: "Long-form & clear", icon: Globe2 },
];

const formats = ["Social caption", "Promotional post", "Product description", "Announcement", "Email draft", "Educational post"];
const tones = ["Professional", "Friendly", "Confident", "Playful"];

function SectionLabel({ children }) {
  return <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">{children}</p>;
}

export default function ContentStudio() {
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const generationInProgress = useRef(false);
  const lastGeneration = useRef(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [platform, setPlatform] = useState("Instagram");
  const [form, setForm] = useState({
    title: "",
    content_type: "Social caption",
    tone: "Professional",
    language: "English",
    product_or_service: "",
    audience: "",
  });
  const selectedPlatform = selected?.content_type?.split("·", 1)[0].trim() || platform;

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get("/content", { signal: controller.signal });
        setItems(data);
        setSelected(data[0] || null);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.detail || "Unable to load saved content.");
      }
    };
    load();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!copied) return undefined;
    const timeout = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timeout);
  }, [copied]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const generate = async (event) => {
    event.preventDefault();
    if (generationInProgress.current) return;
    const title = form.title.trim();
    const productOrService = form.product_or_service.trim();
    if (title.length < 2 || productOrService.length < 2) {
      setError("Enter a working title and a topic or product with at least two characters.");
      return;
    }
    generationInProgress.current = true;
    setLoading(true);
    setError("");
    try {
      const request = {
        ...form,
        title,
        platform,
        content_format: form.content_type,
        content_type: `${platform} · ${form.content_type}`,
        product_or_service: productOrService,
        audience: form.audience.trim(),
      };
      const signature = JSON.stringify({
        title,
        content_type: form.content_type,
        tone: form.tone,
        language: form.language,
        product_or_service: productOrService,
        audience: form.audience.trim(),
        platform,
      });
      request.previous_draft = lastGeneration.current?.signature === signature
        ? lastGeneration.current.body
        : null;
      const { data } = await api.post("/content", request);
      setItems((current) => [data, ...current]);
      setSelected(data);
      lastGeneration.current = { signature, body: data.body };
    } catch {
      setError("We couldn't create your draft right now. Please try again. Your inputs are still here.");
    } finally {
      generationInProgress.current = false;
      setLoading(false);
    }
  };

  const saveEdit = async () => {
    if (!selected) return;
    setError("");
    try {
      const { data } = await api.patch(`/content/${selected.id}`, { title: selected.title, body: selected.body });
      setItems((current) => current.map((item) => item.id === data.id ? data : item));
      setSelected(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to save these edits.");
    }
  };

  const saveResource = async () => {
    if (!selected) return;
    setError("");
    try {
      await api.post("/resources", { title: selected.title, category: "Marketing content", data: selected });
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to save this piece to your library.");
    }
  };

  const remove = async (id) => {
    setError("");
    try {
      await api.delete(`/content/${id}`);
      const next = items.filter((item) => item.id !== id);
      setItems(next);
      if (selected?.id === id) setSelected(next[0] || null);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete this piece of content.");
    }
  };

  const copyContent = async () => {
    if (!selected?.body) return;
    try {
      await navigator.clipboard.writeText(selected.body);
      setCopied(true);
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Your AI writing workspace"
        title="Content studio"
        description="Turn a good idea into clear, on-brand marketing copy, ready for the channel you choose."
      />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(330px,0.82fr)_minmax(0,1.35fr)]">
        <form onSubmit={generate} className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
          <div className="ai-gradient relative overflow-hidden px-5 py-5 text-white">
            <div className="soft-grid absolute inset-0 opacity-25" />
            <div className="relative flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10"><WandSparkles size={18} className="text-teal-200" /></span>
              <span><span className="block text-sm font-bold">Create with AI</span><span className="mt-1 block text-[11px] text-slate-300">A thoughtful first draft, shaped by your brief.</span></span>
            </div>
          </div>
          <div className="space-y-5 p-5">
            <div>
              <SectionLabel>Choose a channel</SectionLabel>
              <div className="grid grid-cols-2 gap-2">
                {platforms.map(({ name, detail, icon: Icon }) => (
                  <button type="button" key={name} onClick={() => setPlatform(name)} className={`flex min-w-0 items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${platform === name ? "border-blue/40 bg-blue/[0.04] ring-2 ring-blue/10" : "border-line hover:border-slate-300 hover:bg-canvas"}`}>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${platform === name ? "bg-blue text-white" : "bg-slate-100 text-slate-500"}`}><Icon size={15} /></span>
                    <span className="min-w-0"><span className="block truncate text-[11px] font-bold text-navy">{name}</span><span className="mt-0.5 block truncate text-[9px] text-slate-500">{detail}</span></span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <SectionLabel>Content format</SectionLabel>
              <div className="flex flex-wrap gap-1.5">
                {formats.map((format) => <button type="button" key={format} onClick={() => update("content_type", format)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold transition ${form.content_type === format ? "border-navy bg-navy text-white" : "border-line bg-white text-slate-600 hover:border-slate-300"}`}>{format}</button>)}
              </div>
            </div>

            <label className="block text-[11px] font-bold text-slate-600">Working title
              <input required minLength={2} value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="e.g. A little more local love" className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal" />
            </label>
            <label className="block text-[11px] font-bold text-slate-600">Topic or product
              <input required minLength={2} value={form.product_or_service} onChange={(event) => update("product_or_service", event.target.value)} placeholder="What should this content be about?" className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal" />
            </label>
            <label className="block text-[11px] font-bold text-slate-600">Who are you speaking to?
              <input value={form.audience} onChange={(event) => update("audience", event.target.value)} placeholder="Your ideal customer" className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal" />
            </label>

            <div className="grid grid-cols-[1fr_130px] gap-3">
              <div>
                <SectionLabel>Tone</SectionLabel>
                <div className="flex flex-wrap gap-1.5">
                  {tones.map((tone) => <button type="button" key={tone} onClick={() => update("tone", tone)} className={`rounded-lg px-2.5 py-2 text-[10px] font-semibold ${form.tone === tone ? "bg-teal/10 text-teal-800" : "bg-slate-50 text-slate-500 hover:bg-slate-100"}`}>{tone}</button>)}
                </div>
              </div>
              <label className="block text-[11px] font-bold text-slate-600">Language
                <select value={form.language} onChange={(event) => update("language", event.target.value)} className="mt-1.5 w-full px-2.5 py-2 text-xs font-medium"><option>English</option><option>Kannada</option><option>Hindi</option></select>
              </label>
            </div>

            <button disabled={loading} aria-busy={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue to-teal px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-blue/15 hover:brightness-105 disabled:opacity-60">
              <Sparkles size={16} />{loading ? "Creating your draft…" : selected ? "Generate another draft" : "Generate content"}
            </button>
            <p className="text-center text-[10px] leading-4 text-slate-400">AI-generated copy is a starting point. Review facts and details before publishing.</p>
          </div>
        </form>

        <div className="space-y-5">
          <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Live preview</p><h2 className="font-display mt-1 text-sm font-extrabold text-navy">{selected ? selected.title : "Your draft will appear here"}</h2></div>
              {selected && <span className="rounded-full bg-teal/10 px-2.5 py-1 text-[10px] font-bold text-teal-800">{selected.content_type}</span>}
            </div>
            {selected ? (
              <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_220px]">
                <div>
                  <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Edit your content</label>
                  <input aria-label="Content title" value={selected.title} onChange={(event) => setSelected({ ...selected, title: event.target.value })} className="w-full border-0 bg-transparent px-0 font-display text-base font-extrabold shadow-none focus:ring-0" />
                  <textarea aria-label="Generated content" value={selected.body} onChange={(event) => setSelected({ ...selected, body: event.target.value })} rows={10} className="mt-2 w-full rounded-xl border-line bg-canvas/60 p-4 text-sm leading-7 text-slate-700" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={saveEdit} className="rounded-lg bg-navy px-3.5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"><PenLine className="mr-1.5 inline" size={14} />Save edits</button>
                    <button onClick={copyContent} className="rounded-lg border border-line bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-canvas">{copied ? <Check className="mr-1.5 inline text-teal-700" size={14} /> : <Copy className="mr-1.5 inline" size={14} />}{copied ? "Copied" : "Copy text"}</button>
                    <button onClick={saveResource} className="rounded-lg border border-line bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-canvas">Save to library</button>
                    <button onClick={() => remove(selected.id)} aria-label="Delete content" className="ml-auto rounded-lg p-2.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15} /></button>
                  </div>
                </div>
                <aside className="rounded-2xl bg-[#F4F7FB] p-3">
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <div className="flex items-center gap-2 border-b border-line pb-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue to-teal text-[10px] font-bold text-white">GP</span>
                      <span><span className="block text-[10px] font-bold text-navy">{selectedPlatform}</span><span className="block text-[9px] text-slate-400">Preview · just now</span></span>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-[11px] leading-5 text-slate-700">{selected.body}</p>
                    <div className="mt-3 rounded-lg bg-gradient-to-br from-blue/10 to-teal/10 px-3 py-5 text-center"><Sparkles size={16} className="mx-auto text-blue" /><p className="mt-2 text-[9px] font-semibold text-slate-500">Your visual goes here</p></div>
                    <div className="mt-3 flex gap-2 text-slate-400"><span className="h-3 w-3 rounded-full bg-rose-300" /><span className="h-3 w-3 rounded-full bg-amber-300" /><span className="h-3 w-3 rounded-full bg-blue-300" /></div>
                  </div>
                </aside>
              </div>
            ) : (
              <div className="flex min-h-[300px] flex-col items-center justify-center px-6 py-12 text-center">
                <span className="ai-gradient flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-blue/15"><WandSparkles size={23} /></span>
                <h3 className="font-display mt-5 text-base font-extrabold text-navy">A blank page, full of possibility</h3>
                <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">Choose your channel, add a few details, and your AI draft will show up here.</p>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Your library</p><h2 className="font-display mt-1 text-sm font-extrabold text-navy">Recent content</h2></div><span className="rounded-full bg-canvas px-2.5 py-1 text-[10px] font-bold text-slate-500">{items.length} saved</span></div>
            {items.length ? <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{items.slice(0, 8).map((item) => <button key={item.id} onClick={() => setSelected(item)} className={`min-w-[155px] max-w-[190px] flex-1 rounded-xl border p-3 text-left transition ${selected?.id === item.id ? "border-blue/35 bg-blue/[0.04]" : "border-line hover:bg-canvas"}`}><span className="block truncate text-[11px] font-bold text-navy">{item.title}</span><span className="mt-1 block truncate text-[10px] text-slate-500">{item.content_type}</span><span className="mt-2 block text-[9px] text-slate-400">{new Date(item.created_at).toLocaleDateString()}</span></button>)}</div> : <p className="mt-3 rounded-xl bg-canvas px-4 py-4 text-xs text-slate-500">Your generated drafts will be saved here.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

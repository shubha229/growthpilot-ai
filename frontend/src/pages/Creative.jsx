import { useState } from "react";
import { Download, ImagePlus, Palette, Sparkles } from "lucide-react";
import PageHeader from "../components/PageHeader";

const sizes = ["1080 × 1080", "1200 × 628", "1080 × 1350"];

function escapeMarkup(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&apos;",
  })[character]);
}

function fileAsDataUrl(file, onLoad, onError) {
  const reader = new FileReader();
  reader.onload = () => onLoad(String(reader.result));
  reader.onerror = onError;
  reader.readAsDataURL(file);
}

export default function Creative() {
  const [form, setForm] = useState({
    template: "General",
    headline: "Make your offer stand out",
    description: "Share something valuable with your customers.",
    cta: "Learn more",
    primary: "#10243A",
    secondary: "#14B8A6",
    size: "1080 × 1080",
  });
  const [logo, setLogo] = useState("");
  const [product, setProduct] = useState("");
  const [error, setError] = useState("");
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const upload = (event, setter) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file to add it to your creative.");
      return;
    }
    fileAsDataUrl(file, setter, () => setError("This image could not be loaded."));
    setError("");
  };

  const dimensions = form.size.split("×").map((part) => Number(part.trim()));
  const [width, height] = dimensions.length === 2 && dimensions.every(Number.isFinite) ? dimensions : [1080, 1080];

  const download = () => {
    const headline = escapeMarkup(form.headline);
    const description = escapeMarkup(form.description);
    const cta = escapeMarkup(form.cta);
    const template = escapeMarkup(form.template);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="background" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${form.primary}"/><stop offset="1" stop-color="${form.secondary}"/></linearGradient></defs><rect width="${width}" height="${height}" rx="40" fill="url(#background)"/>${logo ? `<image href="${logo}" x="64" y="58" width="110" height="80" preserveAspectRatio="xMidYMid meet"/>` : ""}<text x="70" y="${height * 0.27}" fill="#b9fff4" font-family="Arial,sans-serif" font-size="${Math.round(width * 0.028)}" font-weight="700" letter-spacing="3">${template.toUpperCase()}</text><foreignObject x="70" y="${height * 0.33}" width="${width * 0.54}" height="${height * 0.36}"><div xmlns="http://www.w3.org/1999/xhtml" style="color:white;font-family:Arial,sans-serif;font-size:${Math.round(width * 0.062)};font-weight:700;line-height:1.08;overflow-wrap:break-word">${headline}</div></foreignObject><foreignObject x="70" y="${height * 0.69}" width="${width * 0.50}" height="${height * 0.12}"><div xmlns="http://www.w3.org/1999/xhtml" style="color:#e5f5f4;font-family:Arial,sans-serif;font-size:${Math.round(width * 0.022)};line-height:1.5">${description}</div></foreignObject>${product ? `<image href="${product}" x="${width * 0.57}" y="${height * 0.27}" width="${width * 0.36}" height="${height * 0.44}" preserveAspectRatio="xMidYMid slice"/>` : ""}<rect x="70" y="${height * 0.84}" width="${width * 0.28}" height="${height * 0.075}" rx="${height * 0.037}" fill="white"/><text x="${width * 0.21}" y="${height * 0.89}" text-anchor="middle" fill="${form.primary}" font-family="Arial,sans-serif" font-size="${Math.round(width * 0.025)}" font-weight="700">${cta}</text></svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "growthpilot-creative.svg";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <PageHeader eyebrow="Make your message visible" title="Creative studio" description="Shape a branded visual for a social post, campaign, or promotion. Preview changes as you make them." actions={<button onClick={download} className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-3 text-xs font-bold text-white hover:bg-blue"><Download size={15} />Download SVG</button>} />
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(300px,0.78fr)_minmax(0,1.3fr)]">
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
          <div className="flex items-center gap-3 border-b border-line px-5 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue/10 text-blue"><Palette size={17} /></span><div><h2 className="font-display text-sm font-extrabold text-navy">Design your creative</h2><p className="mt-0.5 text-[10px] text-slate-500">A few simple details make it yours.</p></div></div>
          <div className="space-y-4 p-5">
            <label className="block text-[11px] font-bold text-slate-600">Template style<select value={form.template} onChange={(event) => update("template", event.target.value)} className="mt-1.5 w-full px-3 py-2.5 text-xs font-medium"><option>General</option><option>Restaurant</option><option>Cafe</option><option>Beauty salon</option><option>Clothing store</option><option>Coaching centre</option></select></label>
            <label className="block text-[11px] font-bold text-slate-600">Canvas size<select value={form.size} onChange={(event) => update("size", event.target.value)} className="mt-1.5 w-full px-3 py-2.5 text-xs font-medium">{sizes.map((size) => <option key={size}>{size}</option>)}</select></label>
            <label className="block text-[11px] font-bold text-slate-600">Headline<input value={form.headline} onChange={(event) => update("headline", event.target.value)} className="mt-1.5 w-full px-3 py-2.5 text-xs font-normal" placeholder="Your key message" /></label>
            <label className="block text-[11px] font-bold text-slate-600">Supporting description<textarea value={form.description} onChange={(event) => update("description", event.target.value)} rows={3} className="mt-1.5 w-full px-3 py-2.5 text-xs font-normal" placeholder="A short detail that brings it to life" /></label>
            <label className="block text-[11px] font-bold text-slate-600">Call to action<input value={form.cta} onChange={(event) => update("cta", event.target.value)} className="mt-1.5 w-full px-3 py-2.5 text-xs font-normal" placeholder="e.g. Visit us today" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="rounded-xl border border-line p-3 text-[10px] font-bold text-slate-600">Primary colour<span className="mt-2 flex items-center gap-2"><input type="color" value={form.primary} onChange={(event) => update("primary", event.target.value)} className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" /><span>{form.primary}</span></span></label>
              <label className="rounded-xl border border-line p-3 text-[10px] font-bold text-slate-600">Accent colour<span className="mt-2 flex items-center gap-2"><input type="color" value={form.secondary} onChange={(event) => update("secondary", event.target.value)} className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" /><span>{form.secondary}</span></span></label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="cursor-pointer rounded-xl border border-dashed border-slate-300 p-3 text-[10px] font-bold text-slate-600 hover:border-blue/40 hover:bg-blue/[0.03]"><ImagePlus className="mb-2 text-blue" size={16} />Brand logo<input type="file" accept="image/*" onChange={(event) => upload(event, setLogo)} className="mt-2 block w-full text-[10px] font-normal" /></label>
              <label className="cursor-pointer rounded-xl border border-dashed border-slate-300 p-3 text-[10px] font-bold text-slate-600 hover:border-blue/40 hover:bg-blue/[0.03]"><ImagePlus className="mb-2 text-teal-700" size={16} />Product photo<input type="file" accept="image/*" onChange={(event) => upload(event, setProduct)} className="mt-2 block w-full text-[10px] font-normal" /></label>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white p-4 shadow-soft sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Canvas preview</p><h2 className="font-display mt-1 text-sm font-extrabold text-navy">{form.template} · {form.size}</h2></div><span className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-2.5 py-1 text-[9px] font-bold text-teal-800"><Sparkles size={11} />Live preview</span></div>
          <div className="rounded-xl bg-[#eef2f8] p-3 sm:p-6">
            <div className="relative mx-auto w-full max-w-[650px] overflow-hidden rounded-xl shadow-floating" style={{ aspectRatio: `${width} / ${height}`, background: `linear-gradient(125deg, ${form.primary} 5%, ${form.primary} 48%, ${form.secondary} 100%)` }}>
              <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 85% 22%, rgba(255,255,255,.55), transparent 25%), linear-gradient(135deg, transparent 55%, rgba(255,255,255,.18) 55.2%, transparent 76%)" }} />
              {logo && <img src={logo} alt="Uploaded business logo" className="absolute left-[6%] top-[5%] h-[9%] max-w-[20%] rounded-lg bg-white/95 object-contain p-1.5" />}
              <div className="absolute left-[7%] top-[25%] z-10 max-w-[55%] text-white">
                <p className="text-[clamp(7px,1.1vw,12px)] font-bold uppercase tracking-[0.2em] text-teal-100">{form.template}</p>
                <h3 className="font-display mt-3 break-words text-[clamp(20px,4.2vw,48px)] font-extrabold leading-[1.05] tracking-[-0.05em]">{form.headline}</h3>
                <p className="mt-3 max-w-[90%] text-[clamp(8px,1.25vw,13px)] leading-relaxed text-white/85">{form.description}</p>
                <span className="mt-5 inline-block rounded-full bg-white px-4 py-2 text-[clamp(8px,1vw,11px)] font-extrabold" style={{ color: form.primary }}>{form.cta}</span>
              </div>
              {product ? <img src={product} alt="Uploaded product" className="absolute bottom-[13%] right-[6%] h-[36%] w-[34%] rounded-2xl border-4 border-white/25 object-cover shadow-xl" /> : <div className="absolute bottom-[12%] right-[7%] flex h-[34%] w-[33%] items-center justify-center rounded-[28%] border border-white/20 bg-white/[0.08] text-white/70"><Sparkles size={22} /></div>}
              <span className="absolute bottom-[5%] left-[7%] text-[clamp(7px,.9vw,10px)] font-semibold tracking-wide text-white/60">YOUR BRAND · YOUR STORY</span>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-canvas px-4 py-3"><p className="text-[10px] leading-4 text-slate-500">Your SVG stays editable and scales cleanly for sharing.</p><button onClick={download} className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-bold text-blue hover:underline"><Download size={13} />Download</button></div>
        </section>
      </div>
    </div>
  );
}

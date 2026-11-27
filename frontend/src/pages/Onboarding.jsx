import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BriefcaseBusiness, Camera, Check, CheckCircle2, Compass,
  Globe2, MapPin, MessageCircle, Save, Sparkles, Store,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const steps = [
  { title: "The essentials", detail: "Tell us what makes your business yours.", icon: Store },
  { title: "Who you serve", detail: "Clarify the people and goals that matter.", icon: Compass },
  { title: "Your brand", detail: "Bring your personality and point of view.", icon: Sparkles },
];

const categoryOptions = ["Food & beverage", "Retail", "Professional services", "Health & wellness"];
const platforms = [
  { name: "Instagram", icon: Camera },
  { name: "Facebook", icon: MessageCircle },
  { name: "WhatsApp", icon: MessageCircle },
  { name: "LinkedIn", icon: BriefcaseBusiness },
  { name: "Google Business", icon: Globe2 },
];
const personalities = ["Trustworthy", "Warm", "Bold", "Thoughtful", "Playful", "Premium"];
const voices = ["Clear & helpful", "Friendly & casual", "Confident & direct", "Warm & inspiring"];

function Field({ label, name, type = "text", required = false, placeholder, form, update, hint }) {
  return (
    <label className="block text-xs font-bold text-slate-700">{label}{required && <span className="ml-1 text-rose-500">*</span>}
      {hint && <span className="mb-1.5 mt-1 block text-[10px] font-normal leading-4 text-slate-500">{hint}</span>}
      <input type={type} required={required} value={form[name] || ""} placeholder={placeholder} onChange={(event) => update(name, event.target.value)} className="mt-1.5 w-full px-3.5 py-3 text-sm font-normal" />
    </label>
  );
}

function TextArea({ label, name, placeholder, form, update, rows = 3, hint }) {
  return (
    <label className="block text-xs font-bold text-slate-700">{label}
      {hint && <span className="mb-1.5 mt-1 block text-[10px] font-normal leading-4 text-slate-500">{hint}</span>}
      <textarea rows={rows} value={form[name] || ""} placeholder={placeholder} onChange={(event) => update(name, event.target.value)} className="mt-1.5 w-full px-3.5 py-3 text-sm font-normal leading-5" />
    </label>
  );
}

function ChoiceGrid({ choices, value, onChange, multiple = false, columns = "grid-cols-2 sm:grid-cols-3" }) {
  const selected = multiple ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
  return (
    <div className={`grid ${columns} gap-2`}>
      {choices.map((choice) => {
        const name = typeof choice === "string" ? choice : choice.name;
        const Icon = typeof choice === "string" ? null : choice.icon;
        const active = multiple ? selected.includes(name) : value === name;
        return (
          <button type="button" key={name} onClick={() => {
            if (!multiple) return onChange(name);
            const next = active ? selected.filter((item) => item !== name) : [...selected, name];
            onChange(next.join(", "));
          }} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition ${active ? "border-blue/40 bg-blue/[0.05] text-blue ring-2 ring-blue/10" : "border-line bg-white text-slate-600 hover:border-slate-300 hover:bg-canvas"}`}>
            {Icon && <Icon size={15} className={active ? "text-blue" : "text-slate-400"} />}
            <span className="flex-1">{name}</span>
            {active && <Check size={13} className="text-blue" />}
          </button>
        );
      })}
    </div>
  );
}

function getErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).filter(Boolean).join(" ");
  return fallback;
}

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [completed, setCompleted] = useState(false);
  const [form, setForm] = useState({
    name: "", category: "", description: "", location: "", website_url: "", contact_email: "",
    target_segments: "", preferred_platforms: "", goals: "", customer_needs: "",
    preferred_language: "English", challenges: "", primary_colour: "#10243A",
    secondary_colour: "#14B8A6", social_links: "", brand_personality: "",
    brand_voice: "", competitors: "", additional_info: "",
  });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNewProfile = searchParams.get("new_profile") === "1";
  const { user } = useAuth();
  const draftKey = `growthpilot_onboarding_${isNewProfile ? "new_" : ""}${user?.id || user?.email || "workspace"}`;

  useEffect(() => {
    const controller = new AbortController();
    if (isNewProfile) {
      setForm({
        name: "", category: "", description: "", location: "", website_url: "", contact_email: "",
        target_segments: "", preferred_platforms: "", goals: "", customer_needs: "",
        preferred_language: "English", challenges: "", primary_colour: "#10243A",
        secondary_colour: "#14B8A6", social_links: "", brand_personality: "",
        brand_voice: "", competitors: "", additional_info: "",
      });
    }
    let draft = {};
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        draft = JSON.parse(saved);
        if (draft.form) setForm((current) => ({ ...current, ...draft.form }));
        if (Number.isInteger(draft.step)) setStep(Math.min(Math.max(draft.step, 0), 2));
      }
    } catch {
      setError("Your saved draft could not be read. You can continue and save a new one.");
    }

    if (!isNewProfile) {
      api.get("/business", { signal: controller.signal }).then(({ data }) => {
        if (!controller.signal.aborted && data) setForm((current) => ({ ...current, ...data, ...(draft.form || {}) }));
      }).catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, "Could not load business profile."));
      });
    }
    return () => controller.abort();
  }, [draftKey, isNewProfile]);

  const update = (key, value) => {
    setDraftStatus("");
    setForm((current) => ({ ...current, [key]: value }));
  };

  const saveDraft = () => {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ form, step }));
      setDraftStatus("Draft saved on this device");
      setError("");
    } catch {
      setError("Could not save your draft in this browser.");
    }
  };

  const continueStep = () => {
    setError("");
    if (step === 0) {
      const missing = ["name", "category", "location"].filter((key) => !(form[key] || "").trim());
      if (missing.length) {
        setError(`Please complete ${missing.map((key) => ({ name: "business name", category: "category", location: "location" })[key]).join(", ")} to continue.`);
        return;
      }
    }
    setStep((current) => Math.min(current + 1, 2));
  };

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        website_url: form.website_url || null,
        contact_email: form.contact_email || null,
        onboarding_complete: true,
      };
      if (isNewProfile) {
        const { data } = await api.post("/businesses", payload);
        localStorage.setItem("growthpilot_business_id", data.id);
        window.dispatchEvent(new Event("growthpilot:businesses-updated"));
      } else {
        try {
          await api.post("/business", payload);
        } catch (createError) {
          if (createError.response?.status !== 409) throw createError;
          await api.patch("/business", payload);
        }
      }
      localStorage.removeItem(draftKey);
      setCompleted(true);
    } catch (err) {
      setError(getErrorMessage(err, "Could not save your business profile."));
    } finally {
      setSaving(false);
    }
  };

  if (completed) {
    return (
      <div className="mx-auto max-w-2xl rounded-[28px] border border-line bg-white px-6 py-12 text-center shadow-soft sm:px-12 sm:py-16">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal/10 text-teal-700"><CheckCircle2 size={30} /></span>
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.17em] text-teal-700">Profile complete</p>
        <h1 className="font-display mt-2 text-3xl font-extrabold tracking-[-0.04em] text-navy">A clearer path to growth starts here.</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">Your business profile is saved. Explore your workspace and turn the next good idea into action.</p>
        <button onClick={() => navigate("/dashboard")} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-bold text-white hover:bg-blue">Go to your workspace <ArrowRight size={16} /></button>
      </div>
    );
  }

  const StepIcon = steps[step].icon;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-blue"><Sparkles size={13} /> Guided business discovery</p>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.04em] text-navy sm:text-3xl">{isNewProfile ? "Add another business profile." : "Let's get to know your business."}</h1>
          <p className="mt-2 text-sm text-slate-500">A few thoughtful details help GrowthPilot make more useful recommendations.</p>
        </div>
        <div className="flex items-center gap-2">
          {draftStatus && <span className="hidden text-[10px] font-semibold text-teal-700 sm:inline">{draftStatus}</span>}
          <button onClick={saveDraft} className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-bold text-slate-600 hover:bg-canvas"><Save size={14} />Save progress</button>
        </div>
      </div>

      <section className="overflow-hidden rounded-[24px] border border-line bg-white shadow-soft">
        <div className="border-b border-line px-5 py-5 sm:px-8">
          <div className="mb-5 flex items-center justify-between">
            <p className="text-xs font-bold text-navy">Step {step + 1} <span className="font-medium text-slate-400">of {steps.length}</span></p>
            <p className="text-[10px] font-semibold text-slate-400">{Math.round(((step + 1) / steps.length) * 100)}% complete</p>
          </div>
          <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue to-teal transition-all duration-500" style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
          <div className="grid grid-cols-3 gap-2">
            {steps.map(({ title, icon: Icon }, index) => (
              <button key={title} disabled={index > step} onClick={() => setStep(index)} className={`flex min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-left sm:px-3 ${index === step ? "bg-blue/[0.05]" : ""}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${index < step ? "bg-teal text-white" : index === step ? "bg-blue text-white" : "bg-slate-100 text-slate-400"}`}>{index < step ? <Check size={15} /> : <Icon size={15} />}</span>
                <span className="hidden min-w-0 sm:block"><span className={`block truncate text-[10px] font-bold ${index <= step ? "text-navy" : "text-slate-400"}`}>{title}</span><span className="mt-0.5 block text-[9px] text-slate-400">{index < step ? "Complete" : index === step ? "In progress" : "Up next"}</span></span>
              </button>
            ))}
          </div>
        </div>

        <div key={step} className="page-enter min-h-[430px] px-5 py-6 sm:px-8 sm:py-8">
          {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-700">{error}</div>}
          {step === 0 && <div className="space-y-6">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.13em] text-blue">01 · The essentials</p><h2 className="font-display mt-1 text-xl font-extrabold text-navy">Start with the basics</h2><p className="mt-1 text-xs text-slate-500">What should customers know about your business?</p></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field form={form} update={update} label="Business name" name="name" required placeholder="e.g. Blue Bird Cafe" />
              <Field form={form} update={update} label="Business category" name="category" required placeholder="Choose one or type your own" />
              <div className="sm:col-span-2 -mt-2 flex flex-wrap gap-1.5">{categoryOptions.map((item) => <button key={item} type="button" onClick={() => update("category", item)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${form.category === item ? "border-blue/30 bg-blue/5 text-blue" : "border-line text-slate-500 hover:bg-canvas"}`}>{item}</button>)}</div>
              <Field form={form} update={update} label="Business location" name="location" required placeholder="City, neighbourhood, or service area" />
              <Field form={form} update={update} label="Website" name="website_url" type="url" placeholder="https://yourbusiness.com" />
              <Field form={form} update={update} label="Contact email" name="contact_email" type="email" placeholder="hello@yourbusiness.com" />
              <div className="sm:col-span-2"><TextArea form={form} update={update} label="What does your business do?" name="description" rows={4} hint="Tell us what you offer and what makes it valuable to your customers." placeholder="We help people in our community…" /></div>
            </div>
          </div>}

          {step === 1 && <div className="space-y-6">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.13em] text-blue">02 · Who you serve</p><h2 className="font-display mt-1 text-xl font-extrabold text-navy">Where do you want to go?</h2><p className="mt-1 text-xs text-slate-500">Choose the customers and outcomes you want to focus on.</p></div>
            <div className="grid gap-5 md:grid-cols-2">
              <TextArea form={form} update={update} label="Target audience" name="target_segments" rows={4} hint="Describe the people most likely to benefit from your business." placeholder="Nearby families, students, local professionals…" />
              <TextArea form={form} update={update} label="Marketing goals" name="goals" rows={4} hint="What would meaningful progress look like over the next few months?" placeholder="Build local awareness, increase repeat visits…" />
              <div><p className="mb-1 text-xs font-bold text-slate-700">Customer needs</p><p className="mb-2.5 text-[10px] text-slate-500">What matters most to the people you serve?</p><TextArea form={form} update={update} label="" name="customer_needs" rows={3} placeholder="Convenience, quality, trust, affordability…" /></div>
              <div><p className="mb-1 text-xs font-bold text-slate-700">Preferred platforms</p><p className="mb-2.5 text-[10px] text-slate-500">Select the places where your customers spend time.</p><ChoiceGrid choices={platforms} value={form.preferred_platforms || ""} onChange={(value) => update("preferred_platforms", value)} multiple /></div>
            </div>
            <div><p className="mb-2.5 text-xs font-bold text-slate-700">Preferred marketing language</p><ChoiceGrid choices={["English", "Kannada", "Hindi"]} value={form.preferred_language} onChange={(value) => update("preferred_language", value)} columns="grid-cols-3" /></div>
          </div>}

          {step === 2 && <div className="space-y-6">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.13em] text-blue">03 · Your brand</p><h2 className="font-display mt-1 text-xl font-extrabold text-navy">Make it sound like you</h2><p className="mt-1 text-xs text-slate-500">A little context helps keep ideas aligned with your brand.</p></div>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2"><TextArea form={form} update={update} label="Current business challenges" name="challenges" rows={3} placeholder="What is currently holding growth back?" /></div>
              <div><p className="mb-2.5 text-xs font-bold text-slate-700">Brand personality</p><ChoiceGrid choices={personalities} value={form.brand_personality || ""} onChange={(value) => update("brand_personality", value)} /></div>
              <div><p className="mb-2.5 text-xs font-bold text-slate-700">Brand voice</p><ChoiceGrid choices={voices} value={form.brand_voice || ""} onChange={(value) => update("brand_voice", value)} columns="grid-cols-1 sm:grid-cols-2" /></div>
              <TextArea form={form} update={update} label="Competitors or alternatives" name="competitors" rows={3} placeholder="Businesses customers may compare you with…" />
              <TextArea form={form} update={update} label="Social profiles and links" name="social_links" rows={3} placeholder="Instagram, Facebook, or your profile URLs…" />
              <div className="md:col-span-2"><TextArea form={form} update={update} label="Anything else we should know?" name="additional_info" rows={3} hint="Optional context: seasonal peaks, service areas, or important details." placeholder="Add any useful context for your growth plan…" /></div>
              <div className="grid w-full max-w-sm grid-cols-2 gap-3">
                <label className="text-xs font-bold text-slate-600">Primary brand colour<input type="color" value={form.primary_colour} onChange={(event) => update("primary_colour", event.target.value)} className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-line bg-white p-1.5" /></label>
                <label className="text-xs font-bold text-slate-600">Accent colour<input type="color" value={form.secondary_colour} onChange={(event) => update("secondary_colour", event.target.value)} className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-line bg-white p-1.5" /></label>
              </div>
            </div>
          </div>}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-line bg-canvas/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <button disabled={step === 0} onClick={() => { setError(""); setStep((current) => Math.max(current - 1, 0)); }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-xs font-bold text-slate-600 hover:bg-canvas disabled:invisible"><ArrowLeft size={14} />Back</button>
          <p className="hidden text-[10px] text-slate-400 sm:block">Your details stay private to your workspace.</p>
          {step < 2 ? <button onClick={continueStep} className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 text-xs font-bold text-white hover:bg-blue">Continue <ArrowRight size={14} /></button> : <button onClick={submit} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue to-teal px-5 py-3 text-xs font-bold text-white shadow-md shadow-blue/15 hover:brightness-105 disabled:opacity-60"><Check size={15} />{saving ? "Saving profile…" : "Finish setup"}</button>}
        </div>
      </section>
      <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-slate-400"><Globe2 size={12} />Built for local business. Designed for steady growth.</div>
    </div>
  );
}

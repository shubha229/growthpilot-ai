import { useState } from "react";
import { ArrowRight, Check, Compass, ShieldCheck, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function authErrorMessage(err) {
  const detail = err.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).filter(Boolean).join(" ");
  return "Unable to continue. Please try again.";
}

export default function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      navigate(isRegister ? "/onboarding" : "/dashboard");
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(480px,0.95fr)]">
      <section className="ai-gradient ai-glow relative hidden overflow-hidden px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-12">
        <div className="soft-grid absolute inset-0 opacity-30" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue to-teal shadow-lg shadow-blue/20"><Sparkles size={20} /></span>
          <span><span className="font-display block text-lg font-extrabold tracking-tight">GrowthPilot</span><span className="mt-0.5 block text-[9px] font-semibold tracking-[0.18em] text-slate-400">GROW WITH INTENTION</span></span>
        </div>
        <div className="relative max-w-xl py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold text-teal-100"><Compass size={13} /> YOUR BUSINESS, IN FOCUS</span>
          <h1 className="font-display mt-7 text-4xl font-extrabold leading-[1.13] tracking-[-0.05em] xl:text-6xl">Good marketing isn&apos;t more marketing. <span className="text-teal-300">It&apos;s more intentional.</span></h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300">A thoughtful growth workspace for the people building local businesses, one good decision at a time.</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {["Understand your business", "Make useful content", "Plan with confidence", "Keep momentum visible"].map((item) => <div key={item} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-3 text-xs font-medium text-slate-200"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal/20 text-teal-200"><Check size={12} /></span>{item}</div>)}
          </div>
        </div>
        <div className="relative flex items-center justify-between border-t border-white/10 pt-5 text-[10px] text-slate-400"><span>Built for the business you&apos;re building.</span><span className="flex items-center gap-1.5"><ShieldCheck size={13} />Private workspace</span></div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[410px]">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue to-teal text-white"><Sparkles size={18} /></span>
            <span className="font-display text-base font-extrabold tracking-tight text-navy">GrowthPilot</span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue">{isRegister ? "Start with a clearer view" : "Welcome back"}</p>
          <h2 className="font-display mt-2 text-3xl font-extrabold tracking-[-0.04em] text-navy">{isRegister ? "Create your workspace" : "Sign in to GrowthPilot"}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{isRegister ? "Your business deserves a growth plan that feels like yours." : "Pick up where you left off and keep the good work moving."}</p>
          {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-700">{error}</div>}
          <form onSubmit={submit} className="mt-7 space-y-4">
            {isRegister && <label className="block text-xs font-bold text-slate-700">Your name
              <input required minLength={2} autoComplete="name" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 w-full px-3.5 py-3 text-sm font-normal" placeholder="How should we address you?" />
            </label>}
            <label className="block text-xs font-bold text-slate-700">Email address
              <input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} className="mt-1.5 w-full px-3.5 py-3 text-sm font-normal" placeholder="you@business.com" />
            </label>
            <label className="block text-xs font-bold text-slate-700">Password
              <input required type="password" minLength={8} autoComplete={isRegister ? "new-password" : "current-password"} value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} className="mt-1.5 w-full px-3.5 py-3 text-sm font-normal" placeholder={isRegister ? "At least 8 characters" : "Enter your password"} />
            </label>
            <button disabled={submitting} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-navy/10 hover:bg-blue disabled:opacity-60">{submitting ? "One moment…" : isRegister ? "Create account" : "Sign in"}{!submitting && <ArrowRight size={16} />}</button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-500">{isRegister ? "Already have a workspace?" : "New to GrowthPilot?"}{" "}<Link className="font-bold text-blue hover:underline" to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
          <p className="mt-10 text-center text-[10px] text-slate-400">By continuing, you agree to use GrowthPilot responsibly and review AI-generated suggestions before publishing.</p>
        </div>
      </section>
    </div>
  );
}

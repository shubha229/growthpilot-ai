export default function PageHeader({ eyebrow, title, description, actions, className = "" }) {
  return (
    <div className={`mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${className}`}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-blue">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-extrabold tracking-[-0.04em] text-navy sm:text-[30px]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

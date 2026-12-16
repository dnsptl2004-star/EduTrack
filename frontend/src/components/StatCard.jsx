export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: {
      icon: 'bg-blue-600 text-white shadow-blue-200',
      border: 'border-t-blue-600',
    },
    emerald: {
      icon: 'bg-emerald-600 text-white shadow-emerald-200',
      border: 'border-t-emerald-600',
    },
    amber: {
      icon: 'bg-amber-500 text-white shadow-amber-200',
      border: 'border-t-amber-500',
    },
    red: {
      icon: 'bg-red-600 text-white shadow-red-200',
      border: 'border-t-red-600',
    },
  };

  const activeTone = tones[tone] || tones.blue;

  return (
    <div
      className={`flex items-center justify-between rounded-2xl border border-slate-200/80 border-t-4 ${activeTone.border} bg-white p-5 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md`}
    >
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        <p className="mt-1.5 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
        {subtitle && <p className="mt-1 text-xs font-medium text-slate-500">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-md ${activeTone.icon}`}>
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}

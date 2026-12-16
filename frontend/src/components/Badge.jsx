export default function Badge({ children, color = 'blue', className = '' }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    red: 'bg-red-50 text-red-700 ring-red-600/20',
    amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    slate: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${colors[color] || colors.blue} ${className}`}
    >
      {children}
    </span>
  );
}

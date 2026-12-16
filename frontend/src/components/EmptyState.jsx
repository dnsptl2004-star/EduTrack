import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'No records found', description = 'Try adjusting your filters or adding a new item.', action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center">
      <Inbox className="h-10 w-10 text-slate-400" />
      <h4 className="mt-3 text-sm font-semibold text-slate-800">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

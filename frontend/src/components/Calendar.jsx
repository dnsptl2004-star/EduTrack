export default function Calendar({ month, records = [] }) {
  // month format: YYYY-MM
  const [yearStr, monthStr] = (month || new Date().toISOString().slice(0, 7)).split('-');
  const year = Number(yearStr);
  const mon = Number(monthStr);
  const firstDay = new Date(year, mon - 1, 1).getDay();
  const daysInMonth = new Date(year, mon, 0).getDate();

  const recordMap = new Map();
  records.forEach((r) => {
    const dt = String(r.attendance_date).slice(0, 10);
    recordMap.set(dt, r.status);
  });

  const statusStyles = {
    present: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    absent: 'bg-red-100 text-red-800 border-red-300',
    late: 'bg-amber-100 text-amber-800 border-amber-300',
    excused: 'bg-blue-100 text-blue-800 border-blue-300',
  };

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[11px] sm:text-xs font-semibold text-slate-500">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="py-1">
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {cells.map((day, idx) => {
          if (!day) return <div key={`empty-${idx}`} className="h-12 sm:h-14 rounded-lg bg-slate-50/60" />;
          const dateStr = `${yearStr}-${monthStr}-${String(day).padStart(2, '0')}`;
          const status = recordMap.get(dateStr);
          return (
            <div
              key={dateStr}
              className={`flex h-12 sm:h-14 flex-col items-center justify-center rounded-lg border text-[11px] sm:text-xs ${
                status ? statusStyles[status] : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span className="font-semibold">{day}</span>
              {status && <span className="text-[9px] sm:text-[10px] capitalize truncate max-w-full px-0.5">{status}</span>}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-slate-600">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-200" /> Present</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-red-200" /> Absent</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-200" /> Late</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-blue-200" /> Excused</span>
      </div>
    </div>
  );
}

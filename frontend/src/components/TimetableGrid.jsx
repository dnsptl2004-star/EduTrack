import { useMemo, useState } from 'react';
import { CalendarDays, List, MapPin, Trash2, User } from 'lucide-react';
import EmptyState from './EmptyState';
import Loader from './Loader';
import DataTable from './DataTable';

const SUBJECT_THEMES = [
  'border-blue-200 bg-blue-50/80 text-blue-950',
  'border-indigo-200 bg-indigo-50/80 text-indigo-950',
  'border-emerald-200 bg-emerald-50/80 text-emerald-950',
  'border-amber-200 bg-amber-50/80 text-amber-950',
  'border-cyan-200 bg-cyan-50/80 text-cyan-950',
  'border-violet-200 bg-violet-50/80 text-violet-950',
];

const BADGE_THEMES = [
  'bg-blue-600 text-white',
  'bg-indigo-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-cyan-600 text-white',
  'bg-violet-600 text-white',
];

function getThemeIndex(code = '') {
  let sum = 0;
  for (let i = 0; i < code.length; i++) sum += code.charCodeAt(i);
  return sum % SUBJECT_THEMES.length;
}

export default function TimetableGrid({
  slots = [],
  loading = false,
  role = 'student',
  onDeleteSlot = null,
}) {
  const [viewMode, setViewMode] = useState('grid');

  const { days, periods, cellMap } = useMemo(() => {
    const baseDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    if (slots.some((s) => s.day_of_week === 'Saturday')) {
      baseDays.push('Saturday');
    }

    const periodMap = new Map();
    const map = new Map();

    for (const slot of slots) {
      const pNum = Number(slot.period_number);
      if (!periodMap.has(pNum)) {
        periodMap.set(pNum, {
          period: pNum,
          start: String(slot.start_time || '').slice(0, 5),
          end: String(slot.end_time || '').slice(0, 5),
        });
      }
      const key = `${slot.day_of_week}::${pNum}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(slot);
    }

    const sortedPeriods = Array.from(periodMap.values()).sort((a, b) => a.period - b.period);
    return { days: baseDays, periods: sortedPeriods, cellMap: map };
  }, [slots]);

  if (loading) return <Loader label="Loading timetable..." />;
  if (!slots || slots.length === 0) {
    return <EmptyState title="No timetable slots scheduled" description="Select a different section or add new timetable periods." />;
  }

  const listColumns = [
    { key: 'day_of_week', label: 'Day' },
    { key: 'period_number', label: 'Period', render: (r) => `Period ${r.period_number}` },
    {
      key: 'time',
      label: 'Timing',
      render: (r) => `${String(r.start_time).slice(0, 5)} – ${String(r.end_time).slice(0, 5)}`,
    },
    ...(role !== 'student' && role !== 'parent'
      ? [{ key: 'class', label: 'Class', render: (r) => `${r.class_name} - ${r.section_name}` }]
      : []),
    {
      key: 'subject_name',
      label: 'Subject',
      render: (r) => (
        <span className="font-medium text-slate-900">
          {r.subject_code} — {r.subject_name}
        </span>
      ),
    },
    ...(role !== 'teacher' ? [{ key: 'teacher_name', label: 'Faculty' }] : []),
    { key: 'room_no', label: 'Room' },
    ...(onDeleteSlot
      ? [
          {
            key: 'actions',
            label: 'Action',
            render: (r) => (
              <button
                type="button"
                onClick={() => onDeleteSlot(r)}
                className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                title="Delete slot"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">
          Showing <strong>{slots.length}</strong> scheduled period{slots.length === 1 ? '' : 's'}
        </p>
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'grid'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" /> Weekly Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'list'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="h-3.5 w-3.5" /> List View
          </button>
        </div>
      </div>

      {viewMode === 'list' ? (
        <DataTable data={slots} columns={listColumns} />
      ) : (
        <>
          {/* Mobile Day-by-Day Card Stack */}
          <div className="space-y-4 md:hidden">
            {days.map((day) => {
              const daySlots = periods
                .flatMap((p) => (cellMap.get(`${day}::${p.period}`) || []).map((s) => ({ ...s, _p: p })))
                .sort((a, b) => a._p.period - b._p.period);
              return (
                <div key={day} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="bg-slate-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
                    {day}
                  </div>
                  {daySlots.length === 0 ? (
                    <p className="p-4 text-xs text-slate-400">No lectures scheduled</p>
                  ) : (
                    <div className="divide-y divide-slate-100 p-2 space-y-2">
                      {daySlots.map((slot) => {
                        const idx = getThemeIndex(slot.subject_code);
                        return (
                          <div key={slot.id} className={`rounded-xl border p-3 text-xs ${SUBJECT_THEMES[idx]}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${BADGE_THEMES[idx]}`}>
                                {slot.subject_code}
                              </span>
                              <span className="font-semibold text-slate-600">
                                P{slot._p.period} ({slot._p.start}–{slot._p.end})
                              </span>
                            </div>
                            <p className="mt-1.5 font-bold text-slate-900">{slot.subject_name}</p>
                            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                              <span>{role === 'teacher' ? `${slot.class_name} - Sec ${slot.section_name}` : slot.teacher_name}</span>
                              {slot.room_no && <span className="font-medium">{slot.room_no}</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Weekly Matrix */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-[820px] w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white">
                <th className="w-32 border-b border-r border-white/10 px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider">
                  Period / Time
                </th>
                {days.map((day) => (
                  <th
                    key={day}
                    className="border-b border-r border-white/10 px-3 py-3.5 text-center text-[11px] font-bold uppercase tracking-wider last:border-r-0"
                  >
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {periods.map((p) => (
                <tr key={p.period} className="align-top">
                  <td className="border-r border-slate-200 bg-slate-50/90 px-4 py-3.5">
                    <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                      Period {p.period}
                    </span>
                    <p className="mt-1.5 font-semibold text-slate-700">
                      {p.start} – {p.end}
                    </p>
                  </td>
                  {days.map((day) => {
                    const cellSlots = cellMap.get(`${day}::${p.period}`) || [];
                    return (
                      <td
                        key={`${day}-${p.period}`}
                        className="border-r border-slate-200/80 p-2 last:border-r-0 bg-white"
                      >
                        {cellSlots.length === 0 ? (
                          <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-[11px] font-medium text-slate-400">
                            Free
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {cellSlots.map((slot) => {
                              const idx = getThemeIndex(slot.subject_code);
                              return (
                                <div
                                  key={slot.id}
                                  className={`group relative rounded-xl border p-2.5 shadow-xs transition hover:shadow-sm ${SUBJECT_THEMES[idx]}`}
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${BADGE_THEMES[idx]}`}>
                                      {slot.subject_code}
                                    </span>
                                    {onDeleteSlot && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteSlot(slot)}
                                        title="Remove slot"
                                        className="rounded p-0.5 text-red-600 opacity-0 transition hover:bg-red-100 group-hover:opacity-100"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>

                                  <p className="mt-1.5 font-bold leading-snug text-slate-900 line-clamp-2">
                                    {slot.subject_name}
                                  </p>

                                  <div className="mt-2 space-y-0.5 text-[11px] text-slate-600">
                                    {role === 'admin' && (
                                      <p className="font-semibold text-slate-800">
                                        {slot.class_name} - Sec {slot.section_name}
                                      </p>
                                    )}
                                    {role === 'teacher' ? (
                                      <p className="font-semibold text-slate-800">
                                        {slot.class_name} - Sec {slot.section_name}
                                      </p>
                                    ) : (
                                      <p className="flex items-center gap-1 truncate">
                                        <User className="h-3 w-3 shrink-0 opacity-70" />
                                        <span className="truncate">{slot.teacher_name}</span>
                                      </p>
                                    )}
                                    {slot.room_no && (
                                      <p className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                                        <MapPin className="h-3 w-3 shrink-0 opacity-70" />
                                        <span>{slot.room_no}</span>
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}

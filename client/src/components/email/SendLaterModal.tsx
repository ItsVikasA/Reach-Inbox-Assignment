import { useMemo, useState } from 'react';
import { Modal } from '../ui/ui';

function fmtOpt(d: Date) {
  return d.toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
}

export function SendLaterModal({ open, onClose, onDone, initial }: { open: boolean; onClose: () => void; onDone: (iso: string) => void; initial?: string }) {
  const [dt, setDt] = useState(() => {
    if (initial) {
      const d = new Date(initial);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    const t = new Date(Date.now() + 24 * 3600_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}T${pad(t.getHours())}:${pad(t.getMinutes())}`;
  });

  const quick = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + 1);
    const at = (h: number, m: number) => {
      const d = new Date(base);
      d.setHours(h, m, 0, 0);
      return d;
    };
    return [
      { label: 'Tomorrow', d: at(9, 0) },
      { label: 'Tomorrow, 10:00 AM', d: at(10, 0) },
      { label: 'Tomorrow, 11:00 AM', d: at(11, 0) },
      { label: 'Tomorrow, 3:00 PM', d: at(15, 0) },
    ];
  }, []);

  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-[13px] font-semibold mb-2">Send Later</div>
      <label className="text-[11px] text-gray-400">Pick date & time</label>
      <input type="datetime-local" value={dt} onChange={(e) => setDt(e.target.value)} className="mt-1 w-full rounded-md border border-gray-200 px-2 py-1.5 text-[12px]" />
      <div className="mt-3 space-y-1.5">
        {quick.map((q) => (
          <button key={q.label} className="block text-[12px] text-gray-600 hover:text-green-700" onClick={() => onDone(q.d.toISOString())}>
            {q.label} <span className="text-gray-300">· {fmtOpt(q.d)}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onClose} className="text-[12px] text-gray-600 px-3 py-1.5">Cancel</button>
        <button onClick={() => onDone(new Date(dt).toISOString())} className="text-[12px] text-green-700 border border-green-500 rounded-full px-4 py-1 hover:bg-green-50">Done</button>
      </div>
    </Modal>
  );
}

import React from 'react';

export function Button({ className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`inline-flex items-center justify-center rounded-md text-[14px] font-medium px-3.5 py-2 border transition disabled:opacity-50 ${className}`} />;
}

export function GreenButton({ className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <Button {...props} className={`bg-green-600 hover:bg-green-700 text-white border-green-600 ${className}`} />;
}

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5 text-[14px] outline-none focus:border-green-500 focus:bg-white ${className}`} />;
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5 text-[14px] outline-none focus:border-green-500 focus:bg-white ${className}`} />;
}

export function Badge({ children, tone = 'gray' }: { children: React.ReactNode; tone?: 'gray' | 'green' | 'orange' | 'red' | 'blue' }) {
  const tones: Record<string, string> = {
    gray: 'bg-gray-100 text-gray-500',
    green: 'bg-green-50 text-green-700 border border-green-200',
    orange: 'bg-orange-50 text-orange-600 border border-orange-200',
    red: 'bg-red-50 text-red-600 border border-red-200',
    blue: 'bg-blue-50 text-blue-600 border border-blue-200',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function Avatar({ name, src, size = 28 }: { name: string; src?: string | null; size?: number }) {
  if (src) return <img src={src} alt={name} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  const initial = (name || 'U').charAt(0).toUpperCase();
  return (
    <div className="rounded-full bg-green-600 text-white flex items-center justify-center font-semibold" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {initial}
    </div>
  );
}

export function Spinner() {
  return <div className="animate-spin h-4 w-4 rounded-full border-2 border-gray-300 border-t-green-600" />;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="py-16 text-center">
      <div className="text-[15px] font-medium text-gray-700">{title}</div>
      {hint && <div className="text-[14px] text-gray-400 mt-1">{hint}</div>}
    </div>
  );
}

export function Modal({ open, onClose, children, width = 'max-w-sm' }: { open: boolean; onClose: () => void; children: React.ReactNode; width?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24">
      <div className="absolute inset-0 bg-black/10" onClick={onClose} />
      <div className={`relative bg-white rounded-lg border border-gray-200 shadow-lg p-4 w-full ${width}`}>{children}</div>
    </div>
  );
}

let toastListener: ((msg: string, kind?: string) => void) | null = null;
export function toast(msg: string, kind = 'info') {
  toastListener?.(msg, kind);
}
export function ToastHost() {
  const [items, setItems] = React.useState<{ id: number; msg: string; kind: string }[]>([]);
  React.useEffect(() => {
    toastListener = (msg, kind = 'info') => {
      const id = Date.now() + Math.random();
      setItems((p) => [...p, { id, msg, kind }]);
      setTimeout(() => setItems((p) => p.filter((i) => i.id !== id)), 3500);
    };
  }, []);
  return (
    <div className="fixed bottom-4 right-4 z-[60] space-y-2">
      {items.map((i) => (
        <div key={i.id} className={`rounded-md border px-3 py-2 text-[12px] shadow-sm bg-white ${i.kind === 'error' ? 'border-red-200 text-red-600' : 'border-green-200 text-gray-700'}`}>
          {i.msg}
        </div>
      ))}
    </div>
  );
}

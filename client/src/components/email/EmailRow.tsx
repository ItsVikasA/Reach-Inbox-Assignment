import { Link } from 'react-router-dom';
import { Star, Clock } from 'lucide-react';
import { Badge } from '../ui/ui';
import type { EmailItem } from '../../types';

function fmt(dt: string) {
  const d = new Date(dt);
  return d.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

export function EmailRow({ email, mode }: { email: EmailItem; mode: 'scheduled' | 'sent' }) {
  const preview = email.body.replace(/<[^>]*>/g, '').slice(0, 80);
  return (
    <Link to={`/email/${email.id}`} className="flex items-center gap-3 border-b border-gray-100 py-3.5 px-2 hover:bg-gray-50/60">
      <div className="w-[180px] shrink-0 text-[14px] text-gray-700 truncate">To: {email.recipient}</div>
      {mode === 'scheduled' ? (
        <Badge tone="orange"><Clock size={10} /> {fmt(email.scheduledAt)}</Badge>
      ) : (
        <Badge tone="gray">Sent</Badge>
      )}
      <div className="min-w-0 flex-1 truncate text-[12px]">
        <span className="font-medium text-gray-800 text-[14px]">{email.subject}</span>
        <span className="text-gray-400 text-[14px]"> - {preview}</span>
      </div>
      <button className="text-gray-300 hover:text-gray-500" onClick={(e) => e.preventDefault()}>
        <Star size={13} />
      </button>
    </Link>
  );
}

export function RecipientChip({ email, onRemove }: { email: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-green-300 bg-green-50 text-green-800 text-[11px] px-2 py-0.5">
      {email}
      {onRemove && <button onClick={onRemove} className="text-green-600 hover:text-green-800">×</button>}
    </span>
  );
}

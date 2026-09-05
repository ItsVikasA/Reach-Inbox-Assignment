import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Archive, Trash2 } from 'lucide-react';
import { Avatar, Spinner, Badge } from '../components/ui/ui';
import { emailApi } from '../services/emailApi';
import type { EmailItem } from '../types';

export function EmailDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [email, setEmail] = useState<EmailItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    emailApi.get(id).then(setEmail).catch((e) => setError(e?.response?.data?.error?.message || 'Failed to load'));
  }, [id]);

  if (error) return <div className="p-10 text-[12px] text-red-500">{error}</div>;
  if (!email) return <div className="p-10 flex justify-center"><Spinner /></div>;

  return (
    <div className="min-h-screen bg-white">
      <div className="flex items-center gap-2 px-6 py-3 border-b border-gray-100">
        <button onClick={() => nav(-1)}><ArrowLeft size={16} /></button>
        <h1 className="text-[14px] font-medium truncate">{email.subject}</h1>
        <div className="ml-auto flex items-center gap-3 text-gray-400">
          <Star size={15} /><Archive size={15} /><Trash2 size={15} />
        </div>
      </div>
      <div className="max-w-[800px] mx-auto px-8 py-6">
        <div className="flex items-start gap-3">
          <Avatar name={email.senderEmail || 'S'} size={32} />
          <div className="flex-1">
            <div className="text-[13px] font-semibold">{email.senderEmail || 'Sender'} <span className="font-normal text-gray-400 text-[11px]">&lt;{email.senderEmail}&gt;</span></div>
            <div className="text-[11px] text-gray-400">to {email.recipient}</div>
          </div>
          <div className="text-[11px] text-gray-400">{new Date(email.sentAt || email.scheduledAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</div>
        </div>
        <div className="mt-2"><Badge tone={email.status === 'SENT' ? 'green' : email.status === 'FAILED' ? 'red' : 'orange'}>{email.status}</Badge></div>
        <div className="mt-4 text-[13px] leading-relaxed whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: email.body }} />
        {email.previewUrl && <a href={email.previewUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-[12px] text-green-700 underline">View Ethereal preview</a>}
        {email.errorMessage && <div className="mt-4 text-[12px] text-red-500">Error: {email.errorMessage}</div>}
      </div>
    </div>
  );
}

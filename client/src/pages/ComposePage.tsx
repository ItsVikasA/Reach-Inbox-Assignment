import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Paperclip, Clock, Upload } from 'lucide-react';
import { toast } from '../components/ui/ui';
import { RecipientChip } from '../components/email/EmailRow';
import { SendLaterModal } from '../components/email/SendLaterModal';
import { senderApi } from '../services/senderApi';
import { emailApi } from '../services/emailApi';
import { parseEmailsFromText } from '../utils/parseEmails';
import type { Sender } from '../types';

export function ComposePage() {
  const nav = useNavigate();
  const [senders, setSenders] = useState<Sender[]>([]);
  const [senderId, setSenderId] = useState('');
  const [toInput, setToInput] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState('');
  const [delay, setDelay] = useState('2');
  const [hourly, setHourly] = useState('200');
  const [body, setBody] = useState('');
  const [startTime, setStartTime] = useState<string>(() => new Date(Date.now() + 5 * 60_000).toISOString());
  const [showLater, setShowLater] = useState(false);
  const [sending, setSending] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    senderApi.list().then((s) => { setSenders(s); if (s[0]) setSenderId(s[0].id); }).catch(() => toast('Failed to load senders', 'error'));
  }, []);

  const addFromInput = () => {
    const { valid, invalid } = parseEmailsFromText(toInput);
    if (invalid.length) toast(`${invalid.length} invalid address(es) ignored`, 'error');
    if (valid.length) {
      setRecipients((p) => Array.from(new Set([...p, ...valid])));
      setToInput('');
    }
  };

  const onFile = async (f: File) => {
    const text = await f.text();
    const { valid, invalid, duplicatesRemoved } = parseEmailsFromText(text);
    setRecipients((p) => Array.from(new Set([...p, ...valid])));
    toast(`${valid.length} email addresses detected${invalid.length ? `, ${invalid.length} invalid ignored` : ''}${duplicatesRemoved ? `, ${duplicatesRemoved} duplicates removed` : ''}`);
  };

  const exec = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    setBody(editorRef.current?.innerHTML || '');
  };

  const submit = async () => {
    if (!senderId) return toast('Select a sender', 'error');
    if (!recipients.length) return toast('Add at least one recipient', 'error');
    if (!subject.trim()) return toast('Subject is required', 'error');
    setSending(true);
    try {
      const html = editorRef.current?.innerHTML || body;
      const r = await emailApi.schedule({
        senderId, subject: subject.trim(), body: html || '(empty)',
        startTime, delaySeconds: Number(delay) || 2, hourlyLimit: Number(hourly) || 200, recipients,
      });
      toast(`Scheduled ${r.scheduled} emails (${r.duplicatesRemoved} duplicates removed)`);
      nav('/dashboard?tab=scheduled');
    } catch (e: any) {
      toast(e?.response?.data?.error?.message || 'Scheduling failed', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="flex items-center gap-2 px-6 py-3">
        <button onClick={() => nav(-1)}><ArrowLeft size={16} /></button>
        <h1 className="text-[15px] font-medium">Compose New Email</h1>
        <div className="ml-auto flex items-center gap-2 text-green-600">
          <Paperclip size={14} className="cursor-pointer" onClick={() => toast('Attachments are metadata-only in this slice')} />
          <Clock size={14} className="cursor-pointer" onClick={() => setShowLater(true)} />
          <button onClick={() => setShowLater(true)} className="text-[11px] border border-green-500 rounded-full px-3 py-1 hover:bg-green-50">
            {startTime ? 'Send Later ✓' : 'Send Later'}
          </button>
        </div>
      </div>

      <div className="max-w-[1100px] mx-auto px-10 py-2 space-y-0">
        <div className="flex items-center gap-3 border-b border-gray-100 py-2.5">
          <span className="text-[11px] text-gray-500 w-[90px]">From</span>
          <select value={senderId} onChange={(e) => setSenderId(e.target.value)} className="text-[12px] bg-gray-50 border border-gray-100 rounded px-2 py-1">
            {senders.map((s) => <option key={s.id} value={s.id}>{s.email}</option>)}
          </select>
        </div>

        <div className="flex items-start gap-3 border-b border-gray-100 py-2.5">
          <span className="text-[11px] text-gray-500 w-[90px] pt-1">To</span>
          <div className="flex-1 flex flex-wrap items-center gap-1.5">
            {recipients.slice(0, 3).map((r) => <RecipientChip key={r} email={r} onRemove={() => setRecipients((p) => p.filter((x) => x !== r))} />)}
            {recipients.length > 3 && <span className="text-[11px] border border-green-300 bg-green-50 text-green-800 rounded-full px-2 py-0.5">+{recipients.length - 3}</span>}
            <input
              value={toInput} onChange={(e) => setToInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addFromInput(); } }}
              onBlur={addFromInput}
              placeholder="recipient@example.com" className="outline-none text-[12px] min-w-[180px] flex-1"
            />
          </div>
          <button onClick={() => fileRef.current?.click()} className="text-[11px] text-green-600 flex items-center gap-1 shrink-0"><Upload size={12} /> Upload List</button>
          <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
        </div>
        {recipients.length > 0 && <div className="text-[11px] text-gray-400 py-1">{recipients.length} email addresses detected</div>}

        <div className="flex items-center gap-3 border-b border-gray-100 py-2.5">
          <span className="text-[11px] text-gray-500 w-[90px]">Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="outline-none text-[12px] flex-1" />
        </div>

        <div className="flex items-center gap-4 py-2.5 text-[11px]">
          <label className="flex items-center gap-2">Delay between 2 emails <input value={delay} onChange={(e) => setDelay(e.target.value)} className="w-12 border border-gray-200 rounded px-1.5 py-1 text-[12px]" placeholder="00" /></label>
          <label className="flex items-center gap-2">Hourly Limit <input value={hourly} onChange={(e) => setHourly(e.target.value)} className="w-12 border border-gray-200 rounded px-1.5 py-1 text-[12px]" placeholder="00" /></label>
          {startTime && <span className="text-gray-400">Starts: {new Date(startTime).toLocaleString()}</span>}
        </div>

        <div className="bg-gray-50/70 rounded-lg p-3 min-h-[280px]">
          <div
            ref={editorRef}
            contentEditable
            data-placeholder="Type Your Reply..."
            onInput={(e) => setBody((e.target as HTMLDivElement).innerHTML)}
            className="compose-editor outline-none text-[12px] min-h-[120px]"
          />
          <div className="flex items-center gap-2 mt-3 bg-white rounded-full px-3 py-1.5 border border-gray-100 text-gray-500 text-[12px] flex-wrap">
            {[['undo', '↩'], ['redo', '↪']] as const}
            <button onClick={() => exec('undo')}>↩</button>
            <button onClick={() => exec('redo')}>↪</button>
            <span className="text-gray-200">|</span>
            <button onClick={() => exec('bold')} className="font-bold">B</button>
            <button onClick={() => exec('italic')} className="italic">I</button>
            <button onClick={() => exec('underline')} className="underline">U</button>
          </div>
        </div>

        <div className="flex justify-end gap-2 py-4">
          <button disabled={sending} onClick={submit} className="bg-green-600 text-white text-[12px] rounded-full px-6 py-1.5 disabled:opacity-50">
            {sending ? 'Scheduling...' : 'Send'}
          </button>
        </div>
      </div>

      <SendLaterModal open={showLater} onClose={() => setShowLater(false)} initial={startTime} onDone={(iso) => { setStartTime(iso); setShowLater(false); toast(`Start time set: ${new Date(iso).toLocaleString()}`); }} />
    </div>
  );
}

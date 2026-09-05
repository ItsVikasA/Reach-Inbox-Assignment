import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ListFilter, RefreshCw } from 'lucide-react';
import { Sidebar } from '../components/layout/Sidebar';
import { EmailRow } from '../components/email/EmailRow';
import { Spinner, EmptyState, toast } from '../components/ui/ui';
import { useAuth } from '../hooks/useAuth';
import { useEmails } from '../hooks/useEmails';
import { emailApi } from '../services/emailApi';
import { slackApi } from '../services/senderApi';
import { debounce } from '../utils/parseEmails';
import type { EmailItem } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'sent' ? 'sent' : 'scheduled';
  const { items, total, scheduledTotal, sentTotal, loading, error, reload, setItems } = useEmails(tab);
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [slack, setSlack] = useState<{ connected: boolean; workspaceName?: string } | null>(null);

  useMemo(() => {
    slackApi.status().then(setSlack).catch(() => setSlack({ connected: false }));
  }, []);

  const doSearch = useMemo(
    () =>
      debounce(async (value: string) => {
        if (!value.trim()) {
          reload();
          return;
        }
        setSearching(true);
        try {
          const r = await emailApi.search(value.trim());
          setItems(r.items as EmailItem[]);
        } catch (e: any) {
          toast(e?.response?.data?.error?.message || 'Search failed', 'error');
        } finally {
          setSearching(false);
        }
      }, 350),
    [reload, setItems],
  );

  return (
    <div className="flex min-h-screen bg-white">
      <Sidebar user={user} scheduledCount={scheduledTotal} sentCount={sentTotal} />
      <main className="flex-1 px-8 py-6 max-w-[1100px]">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex items-center gap-2 flex-1 rounded-full bg-white border border-gray-200 px-4 py-2.5 shadow-sm">
            <Search size={16} className="text-gray-400" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); doSearch(e.target.value); }}
              placeholder="Search"
              className="bg-transparent outline-none text-[14px] flex-1"
            />
            {searching && <Spinner />}
          </div>
          <button className="text-gray-400 hover:text-gray-600 p-2" title="Filter"><ListFilter size={17} /></button>
          <button className="text-gray-400 hover:text-gray-600 p-2" onClick={() => { setQ(''); reload(); }} title="Refresh"><RefreshCw size={17} /></button>
          <div className="ml-2 flex items-center gap-2">
            {slack && !slack.connected ? (
              <a href={slackApi.connectUrl()} className="text-[13px] border border-gray-200 rounded-full px-3.5 py-2 hover:bg-gray-50">Connect Slack</a>
            ) : slack?.connected ? (
              <button
                className="text-[13px] border border-gray-200 rounded-full px-3.5 py-2 hover:bg-gray-50"
                onClick={async () => { await slackApi.disconnect(); setSlack({ connected: false }); toast('Slack disconnected'); }}
              >
                Slack: {slack.workspaceName || 'on'} · Disconnect
              </button>
            ) : null}
          </div>
        </div>

        <div className="inline-flex gap-1 mb-4 rounded-xl border border-gray-200 bg-white p-1 shadow-sm text-[14px]">
          <button onClick={() => setParams({ tab: 'scheduled' })} className={`px-4 py-2 rounded-lg transition ${tab === 'scheduled' ? 'bg-green-600 text-white font-semibold shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}>Scheduled</button>
          <button onClick={() => setParams({ tab: 'sent' })} className={`px-4 py-2 rounded-lg transition ${tab === 'sent' ? 'bg-green-600 text-white font-semibold shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}>Sent</button>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center"><Spinner /></div>
        ) : error ? (
          <div className="py-16 text-center text-[12px] text-red-500">{error} <button className="underline ml-2" onClick={reload}>Retry</button></div>
        ) : items.length === 0 ? (
          <EmptyState title={q ? 'No results' : tab === 'scheduled' ? 'No scheduled emails' : 'No sent emails'} hint={q ? 'Try a different search' : 'Compose an email to get started'} />
        ) : (
          <div>
            {items.map((e) => <EmailRow key={e.id} email={e} mode={tab} />)}
          </div>
        )}
      </main>
    </div>
  );
}

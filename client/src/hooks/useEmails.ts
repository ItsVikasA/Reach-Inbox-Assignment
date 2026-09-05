import { useCallback, useEffect, useState } from 'react';
import { emailApi } from '../services/emailApi';
import type { EmailItem } from '../types';

export function useEmails(tab: 'scheduled' | 'sent') {
  const [items, setItems] = useState<EmailItem[]>([]);
  const [total, setTotal] = useState(0);
  const [scheduledTotal, setScheduledTotal] = useState(0);
  const [sentTotal, setSentTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [scheduled, sent] = await Promise.all([
        emailApi.scheduled(1, 50),
        emailApi.sent(1, 50),
      ]);
      const activeData = tab === 'scheduled' ? scheduled : sent;
      setItems(activeData.items);
      setTotal(activeData.total);
      setScheduledTotal(scheduled.total);
      setSentTotal(sent.total);
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || 'Failed to load emails');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [load]);

  return { items, total, scheduledTotal, sentTotal, loading, error, reload: load, setItems, setTotal };
}

import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Clock, Send, PenLine } from 'lucide-react';
import { Avatar } from '../ui/ui';
import type { User } from '../../types';

export function Sidebar({ user, scheduledCount, sentCount }: { user: User | null; scheduledCount: number; sentCount: number }) {
  const nav = useNavigate();
  const location = useLocation();
  const activeTab = new URLSearchParams(location.search).get('tab') || 'scheduled';
  return (
    <aside className="w-[200px] shrink-0 border-r border-gray-100 pr-3 pl-4 py-4 flex flex-col gap-3 min-h-screen">
      <div className="text-[24px] font-black tracking-tight leading-none select-none" style={{ fontFamily: 'monospace' }}>
        ONB
      </div>
      <div className="flex items-center gap-2 rounded-lg bg-gray-50 border border-gray-100 px-2 py-1.5">
        <Avatar name={user?.name || 'U'} src={user?.avatarUrl} size={26} />
        <div className="min-w-0">
          <div className="text-[13px] font-semibold truncate">{user?.name || '...'}</div>
          <div className="text-[12px] text-gray-400 truncate">{user?.email || ''}</div>
        </div>
      </div>
      <button onClick={() => nav('/compose')} className="rounded-full border border-green-500 text-green-700 text-[14px] font-medium py-2 hover:bg-green-50 flex items-center justify-center gap-1">
        <PenLine size={13} /> Compose
      </button>
      <div>
        <div className="text-[11px] uppercase tracking-wider text-gray-400 px-1 mb-2">Core</div>
        <NavLink to="/dashboard?tab=scheduled" className={() => `flex items-center gap-2 rounded-md px-2.5 py-2 text-[14px] ${location.pathname === '/dashboard' && activeTab === 'scheduled' ? 'bg-green-50 text-green-800 font-semibold' : 'text-gray-600 hover:bg-gray-50'}`}>
          <Clock size={13} /> Scheduled <span className="ml-auto text-[10px] text-gray-400">{scheduledCount}</span>
        </NavLink>
        <NavLink to="/dashboard?tab=sent" className={() => `flex items-center gap-2 rounded-md px-2.5 py-2 text-[14px] ${location.pathname === '/dashboard' && activeTab === 'sent' ? 'bg-green-50 text-green-800 font-semibold' : 'text-gray-600 hover:bg-gray-50'}`}>
          <Send size={13} /> Sent <span className="ml-auto text-[10px] text-gray-400">{sentCount}</span>
        </NavLink>
      </div>
    </aside>
  );
}

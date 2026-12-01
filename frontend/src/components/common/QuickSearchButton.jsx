import { Search } from 'lucide-react';
import { openQuickSearch } from './QuickSearch.jsx';

export default function QuickSearchButton({ className = '' }) {
  return (
    <button onClick={openQuickSearch} className={`rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 ${className}`} aria-label="Search pages and events (Ctrl+K)" title="Search (Ctrl+K)">
      <Search className="h-5 w-5" />
    </button>
  );
}

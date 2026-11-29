import { useState } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Students only: bookmark an event to find it again on the My Calendar page.
export default function SaveEventButton({ eventId }) {
  const { user } = useAuth();
  const toast = useToast();
  const { data, reload } = useFetch(user?.role === 'STUDENT' && eventId ? `/saved/event/${eventId}` : null);
  const [busy, setBusy] = useState(false);
  if (user?.role !== 'STUDENT' || !data) return null;

  const toggle = async () => {
    setBusy(true);
    try {
      if (data.saved) await api.delete(`/saved/event/${eventId}`); else await api.put(`/saved/event/${eventId}`);
      toast.success(data.saved ? 'Removed from saved events' : 'Saved. Find it on My Calendar.');
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <button onClick={toggle} disabled={busy} aria-pressed={data.saved} className={`btn-sm ${data.saved ? 'btn-outline' : 'btn-primary'} inline-flex items-center gap-1`}>
      {data.saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
      {data.saved ? 'Saved' : 'Save'}
    </button>
  );
}

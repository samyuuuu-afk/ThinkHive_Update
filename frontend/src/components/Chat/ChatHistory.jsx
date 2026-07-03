import { useEffect, useState } from "react";
import { List, X } from "lucide-react";
import { getChats, getChat } from "../../services/api";
import { useChatStore } from "../../store/useChatStore";

export default function ChatHistory({ open, onClose }) {
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const load = useChatStore(s => s.load);
  const setCurrentChatId = useChatStore(s => s.setCurrentChatId);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    getChats().then(d => { setChats(d); console.debug("getChats result:", d); }).catch((e)=>{ console.error(e); setError(e?.response?.data?.detail || e.message || "Failed to load chats"); }).finally(()=>setLoading(false));
  }, [open]);

  async function openChat(id) {
    try {
      const c = await getChat(id);
      // c.messages expected array of {role, content, meta}
      load(c.messages || []);
      setCurrentChatId(c.id);
      onClose();
    } catch (e) { console.error(e); }
  }

  if (!open) return null;
  const userFriendlyError = error ? (
    error.includes("Not authenticated") ? "Not signed in — please log in to view chat history." :
    error.includes("Network Error") ? "Cannot reach backend — ensure the server is running." :
    error.includes("Access Denied") || error.includes("permission") ? "Access denied — your account lacks permissions." :
    error
  ) : null;

  return (
    <div className="absolute right-6 top-16 w-96 rounded-lg border border-white/10 bg-[#0b1220] p-3 shadow-lg z-50">
      <div className="flex items-center justify-between pb-2">
        <div className="flex items-center gap-2 text-sm text-white/80"><List size={14} /> Chats</div>
        <button onClick={onClose} className="text-white/40 hover:text-white"><X size={14} /></button>
      </div>
      <div className="max-h-80 overflow-auto">
        {loading && <div className="text-xs text-white/40">Loading...</div>}
        {!loading && error && <div className="text-xs text-red-400">{userFriendlyError}</div>}
        {!loading && !error && chats.length === 0 && <div className="text-xs text-white/40">No chats yet</div>}
        {!loading && chats.map(c => (
          <div key={c.id} className="cursor-pointer rounded p-2 hover:bg-white/5" onClick={()=>openChat(c.id)}>
            <div className="text-xs text-white/80">{new Date(c.created_at).toLocaleString()}</div>
            <div className="text-sm text-white/90 truncate">{(c.messages?.[0]?.content||"-").slice(0,120)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

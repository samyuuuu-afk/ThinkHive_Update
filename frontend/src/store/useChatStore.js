import { create } from "zustand";
import toast from "react-hot-toast";
import { sendQuery } from "../services/api";

const STORAGE_KEY = "thinkhive_chat_messages";
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : "Low";

const loadMessages = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
};

const saveMessages = (messages) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages || [])); } catch (e) { /* ignore */ }
};

export const useChatStore = create((set, get) => ({
  messages: loadMessages(), isLoading: false, currentChatId: null, language: 'en',
  async send(query, language = 'en') {
    const userMsg = { id: Date.now(), role: "user", content: query };
    const afterUser = [...get().messages, userMsg];
    set({ messages: afterUser, isLoading: true });
    saveMessages(afterUser);
    try {
      const d = await sendQuery(query, 8, get().currentChatId, language);
      const assistantMsg = {
        id: Date.now() + 1,
        role: "assistant",
        content: d.answer,
        meta: {
          confidence: { score: d.confidence, level: cap(d.confidence_label) },
          sources: d.citations?.map(c => ({ doc_name: c.document_name, relevance_score: c.score, page: c.page_number })) || [],
          contradiction_detected: d.contradiction_flag
        }
      };
      const afterAssistant = [...get().messages, assistantMsg];
      const newState = { messages: afterAssistant, isLoading: false };
      if (d.chat_id) newState.currentChatId = d.chat_id;
      set(newState);
      saveMessages(afterAssistant);
    } catch (e) {
      set({ isLoading: false });
      toast.error(e?.response?.data?.detail || "Query failed");
    }
  },
  clear() { set({ messages: [], currentChatId: null }); saveMessages([]); },
  load(messages) { set({ messages }); saveMessages(messages); },
  newChat() { set({ messages: [], currentChatId: null }); saveMessages([]); },
  setCurrentChatId(id) { set({ currentChatId: id }); },
  setLanguage(lang) { set({ language: lang }); },
}));

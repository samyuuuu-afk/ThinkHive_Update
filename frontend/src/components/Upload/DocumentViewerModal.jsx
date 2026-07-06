import { useEffect } from "react";
import { X } from "lucide-react";

export default function DocumentViewerModal({ open, title, children, onClose }) {
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") onClose?.();
    }
    if (open) window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl mx-4 rounded-2xl border border-white/10 bg-[#131929]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-semibold text-white truncate">{title}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-white/30 hover:bg-white/5 hover:text-white/70">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-5 max-h-[70vh] overflow-auto">{children}</div>
      </div>
    </div>
  );
}


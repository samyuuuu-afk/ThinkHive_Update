import React, { useState } from 'react';
import { Globe } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'ta', name: 'Tamil', flag: '🇮🇳' },
  { code: 'te', name: 'Telugu', flag: '🇮🇳' },
  { code: 'hi', name: 'Hindi', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', flag: '🇮🇳' },
];

export default function LanguageSelector({ selectedLanguage, onLanguageChange }) {
  const [open, setOpen] = useState(false);

  const current = LANGUAGES.find(l => l.code === selectedLanguage);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#1C2540] hover:bg-[#243060] px-3 py-2 text-xs text-white transition"
        title="Select language"
      >
        <Globe size={14} />
        <span>{current?.flag} {current?.name}</span>
      </button>

      {open && (
        <div className="absolute top-full mt-1 right-0 bg-[#0D1220] border border-white/10 rounded-lg shadow-lg z-50">
          {LANGUAGES.map(lang => (
            <button
              key={lang.code}
              onClick={() => {
                onLanguageChange(lang.code);
                setOpen(false);
              }}
              className={`w-full flex items-center gap-2 px-4 py-2 text-sm transition whitespace-nowrap ${
                selectedLanguage === lang.code
                  ? 'bg-[#4F8EF7]/20 text-[#4F8EF7]'
                  : 'text-white/70 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>{lang.flag}</span>
              <span>{lang.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

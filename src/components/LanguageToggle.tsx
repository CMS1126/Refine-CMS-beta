"use client";

import { Globe } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { cn } from "@/lib/format";

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium shadow-sm",
        className
      )}
    >
      <Globe className="ml-1.5 h-3.5 w-3.5 text-slate-400" />
      <button
        type="button"
        onClick={() => setLang("en")}
        className={cn(
          "rounded-md px-2 py-1 transition-colors",
          lang === "en"
            ? "bg-royal-600 text-white"
            : "text-slate-600 hover:bg-slate-100"
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("km")}
        className={cn(
          "rounded-md px-2 py-1 transition-colors",
          lang === "km"
            ? "bg-royal-600 text-white"
            : "text-slate-600 hover:bg-slate-100"
        )}
      >
        ខ្មែរ
      </button>
    </div>
  );
}

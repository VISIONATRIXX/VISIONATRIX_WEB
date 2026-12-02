"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Application runtime error:", error);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#0b0b0f] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#121217] border border-[#c5a880]/30 rounded-lg p-8 text-center shadow-2xl flex flex-col items-center gap-5">
        <div className="w-12 h-12 rounded-full bg-[#c5a880]/10 border border-[#c5a880]/30 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-[#c5a880]" />
        </div>

        <div className="flex flex-col gap-2">
          <span className="font-mono text-[10px] tracking-[0.25em] text-[#c5a880] uppercase">
            [ SYSTEM INTERRUPT ]
          </span>
          <h1 className="font-display text-xl font-bold tracking-[0.1em] uppercase">
            UNEXPECTED RENDER FAULT
          </h1>
          <p className="font-sans text-xs text-[#9999aa] leading-relaxed">
            A temporary runtime error occurred while rendering this view. You can retry recovery or return to the studio home.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 w-full pt-2">
          <button
            type="button"
            onClick={() => retry()}
            className="flex-1 min-w-[130px] py-3 px-4 bg-[#c5a880] hover:bg-[#d8be99] text-black font-outfit text-[11px] font-bold tracking-[0.18em] uppercase rounded-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>TRY AGAIN</span>
          </button>
          <Link
            href="/"
            className="flex-1 min-w-[130px] py-3 px-4 border border-white/15 hover:border-[#c5a880]/50 text-white hover:text-[#c5a880] font-outfit text-[11px] font-semibold tracking-[0.18em] uppercase rounded-sm transition-colors flex items-center justify-center gap-2"
          >
            <Home className="w-3.5 h-3.5" />
            <span>RETURN HOME</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

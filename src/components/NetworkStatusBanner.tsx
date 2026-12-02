"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export default function NetworkStatusBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const updateStatus = () => {
      setIsOffline(!navigator.onLine);
    };

    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);

    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[15000] bg-[#121217]/95 border border-amber-500/40 text-amber-200 px-4 py-2.5 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-2.5 font-mono text-[10px] tracking-[0.15em] uppercase"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>OFFLINE MODE // SOME ACTIONS REQUIRE CONNECTION</span>
    </div>
  );
}

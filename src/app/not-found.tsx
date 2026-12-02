import Link from "next/link";
import { Compass, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#0b0b0f] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#121217] border border-[#c5a880]/25 rounded-lg p-8 text-center shadow-2xl flex flex-col items-center gap-5">
        <div className="w-12 h-12 rounded-full bg-[#c5a880]/10 border border-[#c5a880]/30 flex items-center justify-center">
          <Compass className="w-6 h-6 text-[#c5a880]" />
        </div>

        <div className="flex flex-col gap-2">
          <span className="font-mono text-[10px] tracking-[0.25em] text-[#c5a880] uppercase">
            [ ERROR 404 // ROUTE UNMAPPED ]
          </span>
          <h1 className="font-display text-2xl font-bold tracking-[0.12em] uppercase">
            SECTOR NOT FOUND
          </h1>
          <p className="font-sans text-xs text-[#9999aa] leading-relaxed">
            The requested coordinate does not exist in the Visionatrix system. Return to the main studio interface.
          </p>
        </div>

        <Link
          href="/"
          className="mt-2 py-3 px-6 bg-[#c5a880] hover:bg-[#d8be99] text-black font-outfit text-[11px] font-bold tracking-[0.18em] uppercase rounded-sm transition-colors flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>RETURN TO STUDIO</span>
        </Link>
      </div>
    </main>
  );
}

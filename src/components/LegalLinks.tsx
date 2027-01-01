import { useState } from "react";
import { createPortal } from "react-dom";
import LegalPages from "@/components/LegalPages";

/** Terms and Privacy opened in place, wherever someone is asked to agree to them. Reading them records nothing. */
export default function LegalLinks({ className = "" }: { className?: string }) {
  const [page, setPage] = useState<"tos" | "privacy" | null>(null);
  return <>
    <div className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-1 ${className}`} data-intro-keep>
      <button type="button" className="min-h-11 text-xs font-semibold text-primary underline underline-offset-4" onClick={() => setPage("tos")}>Terms of Service</button>
      <button type="button" className="min-h-11 text-xs font-semibold text-primary underline underline-offset-4" onClick={() => setPage("privacy")}>Privacy Policy</button>
    </div>
    {page && createPortal(<div className="fixed inset-0 z-[240] overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label="Terms of Service and Privacy Policy">
      <LegalPages initialPage={page} onBack={() => setPage(null)} />
    </div>, document.body)}
  </>;
}

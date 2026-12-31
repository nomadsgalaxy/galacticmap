"use client";

import { useEffect, useState } from "react";
import { SAVE_FAILED } from "../db";

export function SaveWarning() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = () => setShown(true);
    window.addEventListener(SAVE_FAILED, show);
    return () => window.removeEventListener(SAVE_FAILED, show);
  }, []);
  if (!shown) return null;
  return (
    <div role="alert" className="fixed inset-x-3 bottom-8 z-[70] mx-auto flex max-w-lg items-center gap-3 rounded-panel bg-error-container p-3 text-sm text-on-error-container shadow-elev-3">
      <p className="flex-1">
        The last change was not saved. The card may hold too much text, or this browser may be out of storage.
        Export your board before you close this page.
      </p>
      <button onClick={() => setShown(false)} className="rounded-control px-2 py-1 font-medium hover:underline">
        Dismiss
      </button>
    </div>
  );
}

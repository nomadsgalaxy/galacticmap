import { Image as ImageIcon, Link2, Type } from "lucide-react";
import { useModKey } from "@/app/_components/useModKey";

/** Shown on a board with nothing on it, so the first card doesn't depend on finding the toolbar's plus. */
export function EmptyBoard({ onImages, onText, onLink }: { onImages: () => void; onText: () => void; onLink: () => void }) {
  const { k } = useModKey();
  const button =
    "flex items-center gap-2 rounded-control border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface transition hover:bg-surface-variant active:scale-[.98]";
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
      <section
        aria-labelledby="empty-board-title"
        className="pointer-events-auto max-w-md rounded-panel border border-outline-variant bg-surface-container/95 p-6 text-center shadow-elev-2 backdrop-blur"
      >
        <h2 id="empty-board-title" className="text-lg font-semibold text-on-surface">Put something on your board</h2>
        <p className="mt-1 text-sm text-on-surface-variant pointer-coarse:hidden">
          Drop pictures anywhere, or paste a screenshot, a link or some text with {k("V")}.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onImages} className={button}><ImageIcon size={16} /> Add images</button>
          <button type="button" onClick={onText} className={button}><Type size={16} /> Start with text</button>
          <button type="button" onClick={onLink} className={button}><Link2 size={16} /> Add a link</button>
        </div>
      </section>
    </div>
  );
}

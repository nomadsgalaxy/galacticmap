"use client";

import { useRef, useState } from "react";

export type SendFeedback = (input: {
  kind: string;
  message: string;
  email: string;
  page: string;
}) => Promise<{ error?: string }>;

// The footer's feedback dialog. With `send` (the hosted app) it's a private form, and a public GitHub issue is
// the second option. Without it (the browser edition has no server) it goes straight to the GitHub report.
//
// The GitHub report: always attaches the page + browser to the GitHub issue text. When you're
// on a board, it also offers an OPTIONAL one-click export of that board to attach — with a clear warning,
// since the issue (and the file you'd drop into it) is public. Nothing leaves the page unless you act.
export function ReportBug({ send }: { send?: SendFeedback }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const [github, setGithub] = useState(!send);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const open = () => {
    const m = window.location.pathname.match(/^\/boards\/([^/]+)/);
    setBoardId(m ? m[1] : null);
    setExported(false);
    setGithub(!send);
    setError(null);
    if (status === "sent") setStatus("idle");
    dialog.current?.showModal();
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!send || status === "sending") return;
    const fields = new FormData(e.currentTarget);
    setStatus("sending");
    setError(null);
    try {
      const res = await send({
        kind: String(fields.get("kind")),
        message: String(fields.get("message")),
        email: String(fields.get("email")),
        page: window.location.pathname,
      });
      setError(res.error ?? null);
      setStatus(res.error ? "idle" : "sent");
    } catch {
      setError("That didn't send. Your message is still here, so check your connection and try again.");
      setStatus("idle");
    }
  };

  const openIssue = () => {
    const body =
      "**What happened?**\n\n\n" +
      "**Steps to reproduce**\n\n\n" +
      "**Expected**\n\n\n" +
      (boardId && exported
        ? "**Debug export:** attached (drag the downloaded .galacticboard.json into this issue).\n\n"
        : "") +
      "---\n" +
      `- Page: ${window.location.href}\n` +
      `- Browser: ${navigator.userAgent}`;
    const url =
      "https://github.com/nomadsgalaxy/galacticmap/issues/new?labels=bug&title=" +
      encodeURIComponent("Bug: ") +
      "&body=" +
      encodeURIComponent(body);
    window.open(url, "_blank", "noopener,noreferrer");
    dialog.current?.close();
  };

  return (
    <>
      <button type="button" onClick={open} className="font-medium text-on-surface hover:underline">
        {send ? "Feedback" : "Report a bug"}
      </button>

      <dialog
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
        aria-labelledby="feedback-title"
        // nokey: the canvas leaves Tab and letter keys alone in here
        className="nokey m-auto w-[min(28rem,92vw)] rounded-panel border border-outline-variant bg-surface-container p-0 text-sm leading-normal text-on-surface shadow-elev-3 backdrop:bg-black/50"
      >
        {status === "sent" ? (
          <div className="flex flex-col gap-4 p-5 text-left">
            <div role="status">
              <h2 id="feedback-title" className="text-base font-semibold text-on-surface">Thanks, we got it</h2>
              <p className="mt-1 text-on-surface-variant">Your feedback was sent to the people who run this site.</p>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => dialog.current?.close()}
              className="self-end rounded-control bg-primary px-4 py-1.5 font-medium text-on-primary shadow-elev-1 transition hover:opacity-90 active:scale-[.98]"
            >
              Close
            </button>
          </div>
        ) : !github ? (
          <form onSubmit={submit} className="flex flex-col gap-4 p-5 text-left">
            <div>
              <h2 id="feedback-title" className="text-base font-semibold text-on-surface">Send feedback</h2>
              <p className="mt-1 text-on-surface-variant">
                This goes privately to the people who run this site, along with the page you&apos;re on, your
                browser type and your account if you&apos;re signed in. It doesn&apos;t include your board.
              </p>
            </div>
            <fieldset className="flex flex-wrap gap-4">
              <legend className="sr-only">What kind of feedback is it?</legend>
              {[["bug", "Something's broken"], ["idea", "Idea"], ["other", "Other"]].map(([value, label], i) => (
                <label key={value} className="flex items-center gap-1.5">
                  <input type="radio" name="kind" value={value} defaultChecked={i === 0} className="accent-primary" />
                  {label}
                </label>
              ))}
            </fieldset>
            <label className="flex flex-col gap-1 font-medium">
              Message
              <textarea
                name="message"
                required
                maxLength={4000}
                rows={5}
                className="resize-y rounded-control border border-outline-variant bg-surface px-3 py-2 font-normal text-on-surface outline-none focus-visible:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1 font-medium">
              Email (optional, if you&apos;re not signed in and want a reply)
              <input
                type="email"
                name="email"
                maxLength={254}
                autoComplete="email"
                className="rounded-control border border-outline-variant bg-surface px-3 py-2 font-normal text-on-surface outline-none focus-visible:border-primary"
              />
            </label>
            {error && <p role="alert" className="text-error">{error}</p>}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button type="button" onClick={() => setGithub(true)} className="mr-auto text-xs text-primary hover:underline">
                Report a bug on GitHub instead
              </button>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="rounded-control px-3 py-1.5 text-on-surface-variant transition hover:bg-surface-variant active:scale-[.98]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={status === "sending"}
                className="rounded-control bg-primary px-4 py-1.5 font-medium text-on-primary shadow-elev-1 transition hover:opacity-90 active:scale-[.98] disabled:opacity-50"
              >
                {status === "sending" ? "Sending…" : "Send"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4 p-5 text-left">
            <div>
              <h2 id="feedback-title" className="text-base font-semibold text-on-surface">Report a bug</h2>
              <p className="mt-1 text-on-surface-variant">
                Your report includes this page&apos;s address and your browser. Add the steps and details on
                GitHub.
              </p>
            </div>

            {boardId && (
              <div className="rounded-control border border-outline-variant bg-surface p-3">
                <p className="font-medium text-on-surface">Attach debug info (optional)</p>
                <p className="mt-1 text-xs text-on-surface-variant">
                  Downloads this board&apos;s full data. It contains your content and images, and the GitHub
                  issue is public, so only attach it if you&apos;re okay sharing that. After it downloads, drag
                  the file into the issue.
                </p>
                <a
                  href={`/api/boards/${boardId}/export`}
                  download
                  onClick={() => setExported(true)}
                  className="mt-2 inline-block rounded-control border border-outline-variant px-3 py-1.5 text-xs font-medium text-on-surface transition hover:bg-surface-variant active:scale-[.98]"
                >
                  Download board data{exported ? " ✓" : ""}
                </a>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="rounded-control px-3 py-1.5 text-on-surface-variant transition hover:bg-surface-variant active:scale-[.98]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={openIssue}
                className="rounded-control bg-primary px-4 py-1.5 font-medium text-on-primary shadow-elev-1 transition hover:opacity-90 active:scale-[.98]"
              >
                Open bug report
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { Editor } from "../../_components/Editor";

// /board/#<id>: a static host can't serve a page per board, and the part after # never leaves the browser.
const subscribe = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

export default function Page() {
  const id = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => null);
  return id === null ? null : <Editor key={id} boardId={id} />;
}

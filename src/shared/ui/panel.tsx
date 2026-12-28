"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** A menu over the game. The game ignores the keyboard while one is open. */
export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} onClose={onClose} aria-label={title}
      className="m-auto max-h-[85dvh] w-[min(36rem,calc(100vw-1.5rem))] overflow-y-auto rounded-lg border-2 border-ink bg-paper text-ink backdrop:bg-ink/40">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-paper py-2 pr-2 pl-5">
        <h2 className="font-pixel text-xl">{title}</h2>
        <button type="button" className="btn btn-round" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
      </header>
      <div className="grid gap-8 p-5">{children}</div>
    </dialog>
  );
}

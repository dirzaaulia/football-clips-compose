'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface PickerPopoverProps {
  ariaLabel: string;
  trigger: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
}

function useDismiss(open: boolean, rootRef: React.RefObject<HTMLDivElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, rootRef, close]);
}

/** Compact dropdown (desktop popover, mobile bottom sheet) that replaces horizontally scrolling chip rows. */
export function PickerPopover({ ariaLabel, trigger, children }: PickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useDismiss(open, rootRef, () => setOpen(false));

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-12 flex items-center justify-between gap-2 px-4 rounded-xl bg-[#0A0A0C] border border-white/10 hover:border-[#DFFF00]/40 text-left transition-colors cursor-pointer"
      >
        <span className="min-w-0 flex-1">{trigger}</span>
        <ChevronDown className={`w-4 h-4 text-white/60 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-black/60 sm:hidden" aria-hidden="true" />
          <div
            role="listbox"
            aria-label={ariaLabel}
            className="fixed inset-x-0 bottom-0 z-50 max-h-[70vh] overflow-y-auto rounded-t-2xl border border-white/10 bg-[#121316] p-2 shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:mt-2 sm:w-full sm:min-w-[20rem] sm:rounded-2xl"
          >
            {children(() => setOpen(false))}
          </div>
        </>
      )}
    </div>
  );
}

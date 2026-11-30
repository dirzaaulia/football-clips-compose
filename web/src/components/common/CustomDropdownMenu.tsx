'use client';

import React from 'react';
import { Check } from 'lucide-react';
import type { DropdownItem } from './CustomDropdown';

interface CustomDropdownMenuProps<T extends string | number> {
  items: DropdownItem<T>[];
  value: T;
  align: 'left' | 'right' | 'popout';
  autoAlign: 'left' | 'right';
  coords: { top: number; left: number };
  menuWidth: string;
  ariaLabel: string;
  onSelect: (value: T) => void;
  onClose: () => void;
}

export function CustomDropdownMenu<T extends string | number>({
  items,
  value,
  align,
  autoAlign,
  coords,
  menuWidth,
  ariaLabel,
  onSelect,
  onClose,
}: CustomDropdownMenuProps<T>) {
  return (
    <>
      {align === 'popout' && (
        <div className="fixed inset-0 z-[9998] bg-black/20" onClick={onClose} />
      )}
      <div
        role="listbox"
        aria-label={ariaLabel}
        style={
          align === 'popout'
            ? { position: 'fixed', top: `${coords.top}px`, left: `${coords.left}px`, zIndex: 9999 }
            : undefined
        }
        className={`${
          align === 'popout'
            ? ''
            : autoAlign === 'right'
              ? 'absolute right-0 mt-2 z-50'
              : 'absolute left-0 mt-2 z-50'
        } ${menuWidth} bg-[#181C20]/95 backdrop-blur-xl border border-[#334155] rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.55)] p-1.5 focus:outline-none transition-all duration-150 origin-top animate-in fade-in-0 zoom-in-95`}
      >
        <div className="max-h-64 overflow-y-auto space-y-1 overscroll-contain">
          {items.map((item) => {
            const isSelected = item.value === value;
            const isItemAmber = item.badgeVariant === 'amber';
            return (
              <button
                key={String(item.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelect(item.value);
                  onClose();
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-xs sm:text-sm transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? isItemAmber
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold'
                      : 'bg-[#1E3A8A]/40 text-[#7098F8] border border-[#7098F8]/30 font-bold'
                    : 'text-[#94A3B8] hover:bg-white/5 hover:text-white font-medium border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 whitespace-nowrap">
                  {item.icon && (
                    <span
                      className={`shrink-0 ${
                        isSelected ? (isItemAmber ? 'text-amber-400' : 'text-[#7098F8]') : 'text-[#94A3B8]'
                      }`}
                    >
                      {item.icon}
                    </span>
                  )}
                  <span className="whitespace-nowrap">{item.label}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-2">
                  {item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                        item.badgeVariant === 'amber'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : item.badgeVariant === 'emerald'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : item.badgeVariant === 'gray'
                              ? 'bg-[#334155]/50 text-[#94A3B8]'
                              : 'bg-[#1E3A8A]/50 text-[#7098F8] border border-[#7098F8]/30'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isSelected && (
                    <Check className={`w-3.5 h-3.5 shrink-0 ${isItemAmber ? 'text-amber-400' : 'text-[#7098F8]'}`} />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

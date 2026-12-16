import React from 'react';

interface SectionCardProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** Shared card shell for every Analytics panel: one title style, one padding, one radius. */
export function SectionCard({ title, subtitle, action, children }: SectionCardProps) {
  return (
    <section className="bg-[#121316] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          {subtitle && <p className="text-xs text-white/60 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

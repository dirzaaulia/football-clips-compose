'use client';

import React from 'react';
import { Search, Plus, X, Check, AlertCircle } from 'lucide-react';

interface TaxonomyTermsPaneProps {
  search: string;
  onSearchChange: (val: string) => void;
  newTerm: string;
  onNewTermChange: (val: string) => void;
  onAddTerm: (e: React.FormEvent) => void;
  onRemoveTerm: (term: string) => void;
  filteredTerms: string[];
  isLoading: boolean;
  isSaving: boolean;
  statusMsg: { text: string; error?: boolean } | null;
}

export function TaxonomyTermsPane({
  search,
  onSearchChange,
  newTerm,
  onNewTermChange,
  onAddTerm,
  onRemoveTerm,
  filteredTerms,
  isLoading,
  isSaving,
  statusMsg,
}: TaxonomyTermsPaneProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0 p-4 space-y-3 overflow-hidden">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search terms in this category..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
          />
        </div>

        <form onSubmit={onAddTerm} className="flex items-center gap-1.5">
          <input
            type="text"
            value={newTerm}
            onChange={(e) => onNewTermChange(e.target.value)}
            placeholder="Add phrase (e.g. commenta)"
            className="w-48 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
          />
          <button
            type="submit"
            disabled={isSaving || !newTerm.trim()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-50 transition"
          >
            <Plus className={`w-3.5 h-3.5 ${isSaving ? 'animate-pulse' : ''}`} />
            <span>{isSaving ? 'Saving...' : 'Add'}</span>
          </button>
        </form>
      </div>

      {statusMsg && (
        <div
          className={`p-2 rounded-lg text-xs font-mono flex items-center gap-1.5 ${
            statusMsg.error
              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
          }`}
        >
          {statusMsg.error ? <AlertCircle className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto pr-1">
        {isLoading ? (
          <div className="flex flex-wrap gap-1.5 animate-pulse">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-6 w-20 bg-slate-900 border border-slate-800 rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {filteredTerms.length === 0 ? (
              <p className="text-xs text-slate-500 p-4 font-mono">No terms found matching search.</p>
            ) : (
              filteredTerms.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-slate-950 border border-slate-800 text-slate-200 hover:border-slate-700 transition"
                >
                  <span>{term}</span>
                  <button
                    onClick={() => onRemoveTerm(term)}
                    title={`Remove "${term}"`}
                    className="text-slate-500 hover:text-rose-400 transition"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

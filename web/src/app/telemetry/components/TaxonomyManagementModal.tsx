'use client';

import React, { useState, useEffect } from 'react';
import { X, BookOpen } from 'lucide-react';
import { adminReadTable, adminUpsertTaxonomy, type TaxonomyEntryPayload } from '@/lib/api-gateway';
import { TaxonomyTermsPane } from './TaxonomyTermsPane';

interface TaxonomyManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TaxonomyManagementModal({ isOpen, onClose }: TaxonomyManagementModalProps) {
  const [entries, setEntries] = useState<TaxonomyEntryPayload[]>([]);
  const [search, setSearch] = useState('');
  const [selectedEntryId, setSelectedEntryId] = useState<string>('interview_global');
  const [newTerm, setNewTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    async function loadTaxonomy() {
      setIsLoading(true);
      try {
        const data = await adminReadTable<TaxonomyEntryPayload>('highlight_taxonomy', 200);
        if (active && Array.isArray(data)) {
          setEntries(data);
          if (data.length > 0) {
            setSelectedEntryId((prev) => (data.some((d) => d.id === prev) ? prev : data[0].id));
          }
        }
      } catch (err: unknown) {
        if (active) {
          setStatusMsg({
            text: err instanceof Error ? err.message : 'Admin authentication required to load taxonomy.',
            error: true,
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadTaxonomy();
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const currentEntry = entries.find((e) => e.id === selectedEntryId);

  const persistTerms = async (updatedTerms: string[], message: string) => {
    if (!currentEntry) return;
    const updated: TaxonomyEntryPayload = { ...currentEntry, terms: updatedTerms };
    setIsSaving(true);
    try {
      await adminUpsertTaxonomy(updated);
      setEntries((prev) => prev.map((item) => (item.id === currentEntry.id ? updated : item)));
      setStatusMsg({ text: message });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: unknown) {
      setStatusMsg({ text: err instanceof Error ? err.message : 'Failed to save taxonomy.', error: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !currentEntry) return;
    const termClean = newTerm.toLowerCase().trim();
    if (currentEntry.terms.includes(termClean)) {
      setStatusMsg({ text: `"${termClean}" already exists in this category`, error: true });
      return;
    }
    await persistTerms([...currentEntry.terms, termClean], `Added "${termClean}" successfully`);
    setNewTerm('');
  };

  const handleRemoveTerm = async (termToRemove: string) => {
    if (!currentEntry) return;
    await persistTerms(
      currentEntry.terms.filter((t) => t !== termToRemove),
      `Removed "${termToRemove}"`,
    );
  };

  const filteredTerms = (currentEntry?.terms || []).filter((t) =>
    t.toLowerCase().includes(search.toLowerCase().trim()),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden font-sans">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                Classification Taxonomy Registry
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase">
                  Dynamic DB
                </span>
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                PostgreSQL public.highlight_taxonomy via Go API Gateway
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-950/40 p-3 overflow-y-auto space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 font-mono">
              Taxonomy Categories ({entries.length})
            </span>
            {isLoading ? (
              <div className="space-y-1.5 p-1 animate-pulse">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-800/50 flex items-center justify-between"
                  >
                    <div className="w-24 h-3.5 bg-slate-800 rounded" />
                    <div className="w-5 h-3.5 bg-slate-800 rounded" />
                  </div>
                ))}
              </div>
            ) : (
              entries.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => setSelectedEntryId(entry.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-mono transition flex items-center justify-between ${
                    selectedEntryId === entry.id
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <span className="truncate">{entry.category}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                    {entry.terms.length}
                  </span>
                </button>
              ))
            )}
          </div>

          <TaxonomyTermsPane
            search={search}
            onSearchChange={setSearch}
            newTerm={newTerm}
            onNewTermChange={setNewTerm}
            onAddTerm={handleAddTerm}
            onRemoveTerm={handleRemoveTerm}
            filteredTerms={filteredTerms}
            isLoading={isLoading}
            isSaving={isSaving}
            statusMsg={statusMsg}
          />
        </div>
      </div>
    </div>
  );
}

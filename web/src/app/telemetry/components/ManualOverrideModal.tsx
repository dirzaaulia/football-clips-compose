import React, { useState } from 'react';
import { X, Video, Check, AlertCircle } from 'lucide-react';
import { adminOverrideMatch } from '@/lib/api-gateway';

interface ManualOverrideModalProps {
  matchId: string;
  matchTitle: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/,
  );
  return match ? match[1] : null;
}

export function ManualOverrideModal({
  matchId,
  matchTitle,
  isOpen,
  onClose,
  onSuccess,
}: ManualOverrideModalProps) {
  const [videoInput, setVideoInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const videoId = extractYouTubeId(videoInput);
    if (!videoId) {
      setErrorMsg('Invalid YouTube URL or Video ID. Expected 11-character alphanumeric ID.');
      return;
    }

    setIsSubmitting(true);
    try {
      await adminOverrideMatch(matchId, videoId);
      setSuccessMsg(`Successfully linked YouTube Video ID: ${videoId}`);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update highlight video.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-[#121316] border border-white/10 rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#FF2E4D]/10 flex items-center justify-center text-[#FF2E4D]">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Force Link Highlight</h3>
              <p className="text-xs font-mono text-white/60">Match ID: {matchId}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-white/80 font-semibold">{matchTitle}</p>
          <p className="text-xs text-white/60">
            Paste an official YouTube video URL or 11-char Video ID to manually associate this highlight.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono font-medium text-white/80 mb-1">
              YouTube Video ID or URL
            </label>
            <input
              type="text"
              value={videoInput}
              onChange={(e) => setVideoInput(e.target.value)}
              placeholder="e.g. dQw4w9WgXcQ or https://youtu.be/..."
              disabled={isSubmitting}
              className="w-full bg-[#0A0A0C] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-[#DFFF00]/35 transition"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#FF2E4D]/10 border border-[#FF2E4D]/30 text-[#FF2E4D] text-xs font-mono">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#DFFF00]/10 border border-[#DFFF00]/30 text-[#DFFF00] text-xs font-mono">
              <Check className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-1.5 rounded-lg text-xs font-mono text-white/60 hover:text-white hover:bg-white/10 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !videoInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-mono font-semibold bg-[#DFFF00] hover:bg-[#cbe600] text-[#0A0A0C] transition disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              <span>{isSubmitting ? 'Linking...' : 'Force Link Video'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

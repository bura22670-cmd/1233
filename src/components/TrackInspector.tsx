import { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Heart,
  Pause,
  Pencil,
  Play,
  X,
} from 'lucide-react';
import type { Song } from '../types';
import { AudioWaveform } from './AudioWaveform';
import { CoverArt } from './CoverArt';
import { formatDuration } from './TransportBar';

interface TrackInspectorProps {
  song: Song;
  isCurrent: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onPlayToggle: (song: Song) => void;
  onSeek: (time: number) => void;
  onToggleFavorite: (song: Song) => void;
  onUpdateSong: (songId: string, updates: { title?: string; lyrics?: string }) => Promise<void>;
  onClose?: () => void;
}

export function TrackInspector({
  song,
  isCurrent,
  isPlaying,
  currentTime,
  duration,
  onPlayToggle,
  onSeek,
  onToggleFavorite,
  onUpdateSong,
  onClose,
}: TrackInspectorProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(song.title);
  const [draftLyrics, setDraftLyrics] = useState(song.lyrics);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftTitle(song.title);
    setDraftLyrics(song.lyrics);
    setEditing(false);
  }, [song.id, song.title, song.lyrics]);

  async function handleSave() {
    setSaving(true);
    try {
      await onUpdateSong(song.id, {
        title: draftTitle.trim() || song.title,
        lyrics: draftLyrics,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  const effectiveTime = isCurrent ? currentTime : 0;
  const effectiveDuration = isCurrent && duration > 0 ? duration : song.durationSeconds || 30;

  return (
    <aside className="flex flex-col gap-5 rounded-lg border border-white/[0.08] bg-[#14161B] p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#8E9199]">Track Inspector</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close track inspector"
            className="flex h-8 w-8 items-center justify-center rounded text-[#8E9199] hover:text-white"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="flex items-start gap-4">
        <CoverArt
          src={song.coverArtUrl}
          alt={song.title}
          className="h-24 w-24 shrink-0 rounded-md border border-white/[0.08]"
          iconSize={28}
        />
        <div className="min-w-0 flex-1 space-y-2">
          {editing ? (
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="w-full rounded border border-white/15 bg-[#0E0F12] px-2.5 py-1.5 text-sm font-semibold text-white focus:border-[#E05A3F] focus:outline-none"
            />
          ) : (
            <h2 className="text-lg font-semibold leading-snug text-white [text-wrap:balance]">
              {song.title}
            </h2>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E9199]">
            <span>{song.genre}</span>
            <span aria-hidden="true">·</span>
            <span>{song.mood}</span>
            {song.bpm ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{song.bpm} BPM</span>
              </>
            ) : null}
          </div>
          <p className="font-mono text-[11px] text-[#6B6E76]">{song.model}</p>
        </div>
      </div>

      {/* Waveform Scrubber */}
      <div className="space-y-2">
        <AudioWaveform
          audioUrl={song.audioUrl}
          currentTime={effectiveTime}
          duration={effectiveDuration}
          isPlaying={isCurrent && isPlaying}
          onSeek={(t) => {
            if (!isCurrent) {
              onPlayToggle(song);
            }
            onSeek(t);
          }}
        />
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[#8E9199]">
          <span>{formatDuration(effectiveTime)}</span>
          <span>{formatDuration(effectiveDuration)}</span>
        </div>
      </div>

      {/* Playback & File Actions */}
      <div className="flex flex-wrap items-center gap-2.5 border-y border-white/[0.08] py-3.5">
        <button
          type="button"
          onClick={() => onPlayToggle(song)}
          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-md bg-[#ECEAE4] px-4 py-2 text-xs font-semibold text-[#0E0F12] hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
        >
          {isCurrent && isPlaying ? (
            <>
              <Pause size={14} fill="currentColor" />
              Pause
            </>
          ) : (
            <>
              <Play size={14} fill="currentColor" />
              Play Track
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(song)}
          aria-label={song.favorite ? 'Remove favorite' : 'Add favorite'}
          className={`inline-flex min-h-[40px] items-center justify-center rounded-md border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
            song.favorite
              ? 'border-[#E05A3F]/50 bg-[#E05A3F]/10 text-[#E05A3F]'
              : 'border-white/[0.1] text-[#B8B6B0] hover:text-white'
          }`}
        >
          <Heart size={15} fill={song.favorite ? 'currentColor' : 'none'} />
        </button>

        <a
          href={song.audioUrl}
          download={`${song.title.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'track'}.${
            song.mimeType.includes('wav') ? 'wav' : 'mp3'
          }`}
          aria-label="Download audio file"
          className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-white/[0.1] px-3 py-2 text-xs font-medium text-[#B8B6B0] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
        >
          <Download size={15} />
        </a>
      </div>

      {/* Prompt summary */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-[#8E9199]">Production Prompt</span>
        <p className="text-xs leading-relaxed text-[#B8B6B0]">{song.prompt}</p>
      </div>

      {/* Lyrics / Notes */}
      <div className="space-y-2 border-t border-white/[0.08] pt-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#8E9199]">Lyrics &amp; Liner Notes</span>
          {editing ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex min-h-[30px] items-center rounded px-2 text-xs text-[#8E9199] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex min-h-[30px] items-center gap-1 rounded bg-[#E05A3F] px-2.5 text-xs font-medium text-white hover:bg-[#EA6A50]"
              >
                <Check size={12} />
                Save
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded px-2 text-xs text-[#8E9199] hover:text-white"
            >
              <Pencil size={12} />
              Edit
            </button>
          )}
        </div>

        {editing ? (
          <textarea
            rows={8}
            value={draftLyrics}
            onChange={(e) => setDraftLyrics(e.target.value)}
            className="w-full rounded-md border border-white/15 bg-[#0E0F12] p-3 text-xs leading-relaxed text-[#ECEAE4] focus:border-[#E05A3F] focus:outline-none"
          />
        ) : (
          <div className="max-h-64 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#D8D6D0]">
            {song.lyrics || 'No lyrics attached to this track.'}
          </div>
        )}
      </div>
    </aside>
  );
}

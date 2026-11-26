import {
  Heart,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Song } from '../types';
import { CoverArt } from './CoverArt';

interface TransportBarProps {
  currentSong: Song | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleFavorite: (song: Song) => void;
  onOpenInspector: (song: Song) => void;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function TransportBar({
  currentSong,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeat,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onToggleRepeat,
  onToggleFavorite,
  onOpenInspector,
}: TransportBarProps) {
  if (!currentSong) {
    return (
      <footer className="flex h-16 md:h-20 shrink-0 items-center justify-between border-t border-white/[0.08] bg-[#13151A] px-4 md:px-6 text-xs text-[#8E9199]">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded border border-white/[0.08] bg-[#1A1D24]" />
          <span>Select or generate a song to begin playback</span>
        </div>
        <span className="hidden sm:inline font-mono tabular-nums text-[#6B6E76]">0:00 / 0:00</span>
      </footer>
    );
  }

  const effectiveDuration = duration || currentSong.durationSeconds || 0;

  return (
    <footer className="flex h-16 md:h-20 shrink-0 items-center justify-between gap-4 border-t border-white/[0.08] bg-[#13151A] px-3 md:px-6">
      {/* Left: Track summary */}
      <div className="flex min-w-0 flex-1 items-center gap-3 md:max-w-[300px]">
        <button
          type="button"
          onClick={() => onOpenInspector(currentSong)}
          className="group flex min-w-0 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] rounded"
        >
          <CoverArt
            src={currentSong.coverArtUrl}
            alt={currentSong.title}
            className="h-10 w-10 md:h-12 md:w-12 shrink-0 rounded border border-white/[0.08]"
            iconSize={18}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[#ECEAE4] group-hover:text-white">
              {currentSong.title}
            </p>
            <p className="truncate text-xs text-[#8E9199]">
              <span>{currentSong.genre}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{currentSong.mode === 'pro' ? 'Full Track' : currentSong.mode === 'clip' ? '30s Clip' : 'Imported'}</span>
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(currentSong)}
          aria-label={currentSong.favorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
            currentSong.favorite
              ? 'text-[#E05A3F]'
              : 'text-[#8E9199] hover:text-[#ECEAE4]'
          }`}
        >
          <Heart size={16} fill={currentSong.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Center: Transport & Scrub */}
      <div className="flex flex-1 max-w-xl flex-col items-center gap-1.5">
        <div className="flex items-center gap-2 md:gap-4">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            aria-pressed={shuffle}
            className={`hidden md:flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
              shuffle ? 'text-[#E05A3F]' : 'text-[#8E9199] hover:text-[#ECEAE4]'
            }`}
          >
            <Shuffle size={15} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous song"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#B8B6B0] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
          >
            <SkipBack size={17} />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ECEAE4] text-[#0E0F12] hover:bg-white transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next song"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#B8B6B0] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
          >
            <SkipForward size={17} />
          </button>

          <button
            type="button"
            onClick={onToggleRepeat}
            aria-label="Toggle repeat"
            aria-pressed={repeat}
            className={`hidden md:flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
              repeat ? 'text-[#E05A3F]' : 'text-[#8E9199] hover:text-[#ECEAE4]'
            }`}
          >
            <Repeat size={15} />
          </button>
        </div>

        <div className="hidden md:flex w-full items-center gap-3">
          <span className="w-10 text-right font-mono text-[11px] tabular-nums text-[#8E9199]">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            aria-label="Seek position"
            min={0}
            max={effectiveDuration || 100}
            step={0.1}
            value={Math.min(currentTime, effectiveDuration || 100)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="studio-slider flex-1"
          />
          <span className="w-10 font-mono text-[11px] tabular-nums text-[#8E9199]">
            {formatDuration(effectiveDuration)}
          </span>
        </div>
      </div>

      {/* Right: Volume */}
      <div className="hidden md:flex w-44 shrink-0 items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute' : 'Mute'}
          className="flex h-9 w-9 items-center justify-center rounded-md text-[#8E9199] hover:text-[#ECEAE4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
        >
          {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
        <input
          type="range"
          aria-label="Volume"
          min={0}
          max={1}
          step={0.01}
          value={muted ? 0 : volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          className="studio-slider w-24"
        />
      </div>
    </footer>
  );
}

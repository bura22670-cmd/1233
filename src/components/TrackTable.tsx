import { useState } from 'react';
import {
  Download,
  Heart,
  ListPlus,
  Music2,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import type { Playlist, Song } from '../types';
import { CoverArt } from './CoverArt';
import { formatDuration } from './TransportBar';

interface TrackTableProps {
  songs: Song[];
  playlists: Playlist[];
  currentSongId: string | null;
  selectedSongId: string | null;
  isPlaying: boolean;
  emptyTitle: string;
  emptySubtitle: string;
  onPlaySong: (song: Song) => void;
  onSelectSong: (song: Song) => void;
  onToggleFavorite: (song: Song) => void;
  onAssignPlaylist: (song: Song, playlistId: string) => void;
  onDeleteSong: (song: Song) => void;
  onGoToCompose: () => void;
}

export function TrackTable({
  songs,
  playlists,
  currentSongId,
  selectedSongId,
  isPlaying,
  emptyTitle,
  emptySubtitle,
  onPlaySong,
  onSelectSong,
  onToggleFavorite,
  onAssignPlaylist,
  onDeleteSong,
  onGoToCompose,
}: TrackTableProps) {
  const [playlistMenuSongId, setPlaylistMenuSongId] = useState<string | null>(null);

  if (songs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-white/[0.08] bg-[#14161B] px-6 py-16 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.08] bg-[#1B1E25] text-[#8E9199]">
          <Music2 size={20} />
        </div>
        <h2 className="text-base font-semibold text-white">{emptyTitle}</h2>
        <p className="mt-1.5 max-w-md text-sm text-[#8E9199]">{emptySubtitle}</p>
        <button
          type="button"
          onClick={onGoToCompose}
          className="mt-5 inline-flex min-h-[40px] items-center rounded-md bg-[#E05A3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#EA6A50] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          Compose a Song
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-visible rounded-lg border border-white/[0.08] bg-[#13151A]">
      <div className="grid grid-cols-[44px_minmax(0,1.6fr)_120px_76px_132px] items-center gap-3 border-b border-white/[0.08] px-4 py-2.5 text-xs font-medium text-[#8E9199] max-sm:grid-cols-[40px_minmax(0,1fr)_64px_88px]">
        <span className="text-center font-mono">#</span>
        <span>Title</span>
        <span className="hidden sm:block">Format</span>
        <span className="text-right font-mono">Length</span>
        <span className="text-right">Actions</span>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {songs.map((song, idx) => {
          const isCurrent = song.id === currentSongId;
          const isSelected = song.id === selectedSongId;
          const menuOpen = playlistMenuSongId === song.id;

          return (
            <div
              key={song.id}
              onClick={() => onSelectSong(song)}
              className={`group relative grid min-h-[54px] cursor-pointer grid-cols-[44px_minmax(0,1.6fr)_120px_76px_132px] items-center gap-3 px-4 py-2 transition-colors max-sm:grid-cols-[40px_minmax(0,1fr)_64px_88px] ${
                isSelected
                  ? 'bg-[#1C1F27]'
                  : 'hover:bg-white/[0.03]'
              }`}
            >
              {/* Play / Track Index */}
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlaySong(song);
                  }}
                  aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                    isCurrent
                      ? 'text-[#E05A3F]'
                      : 'text-[#8E9199] group-hover:text-white'
                  }`}
                >
                  {isCurrent && isPlaying ? (
                    <Pause size={15} fill="currentColor" />
                  ) : isCurrent ? (
                    <Play size={15} fill="currentColor" />
                  ) : (
                    <>
                      <span className="font-mono text-xs tabular-nums group-hover:hidden">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <Play size={14} fill="currentColor" className="hidden group-hover:block" />
                    </>
                  )}
                </button>
              </div>

              {/* Cover + Title + Unboxed Metadata */}
              <div className="flex min-w-0 items-center gap-3">
                <CoverArt
                  src={song.coverArtUrl}
                  alt={song.title}
                  className="h-10 w-10 shrink-0 rounded border border-white/[0.08]"
                  iconSize={16}
                />
                <div className="min-w-0">
                  <p
                    className={`truncate text-sm font-medium ${
                      isCurrent ? 'text-[#E05A3F]' : 'text-[#ECEAE4]'
                    }`}
                  >
                    {song.title}
                  </p>
                  <p className="truncate text-xs text-[#8E9199]">
                    <span>{song.genre}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{song.mood}</span>
                    {song.bpm ? (
                      <>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span className="font-mono tabular-nums">{song.bpm} BPM</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </div>

              {/* Format */}
              <div className="hidden truncate text-xs text-[#8E9199] sm:block">
                {song.mode === 'pro'
                  ? 'Full Track'
                  : song.mode === 'clip'
                    ? '30s Clip'
                    : 'Local Audio'}
              </div>

              {/* Duration */}
              <div className="text-right font-mono text-xs tabular-nums text-[#8E9199]">
                {song.durationSeconds ? formatDuration(song.durationSeconds) : song.mode === 'clip' ? '0:30' : '--:--'}
              </div>

              {/* Actions */}
              <div
                className="flex items-center justify-end gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onToggleFavorite(song)}
                  aria-label={song.favorite ? 'Remove favorite' : 'Favorite song'}
                  className={`flex h-9 w-9 items-center justify-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                    song.favorite
                      ? 'text-[#E05A3F]'
                      : 'text-[#8E9199] hover:text-white'
                  }`}
                >
                  <Heart size={15} fill={song.favorite ? 'currentColor' : 'none'} />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPlaylistMenuSongId(menuOpen ? null : song.id)}
                    aria-label="Add to playlist"
                    className="hidden sm:flex h-9 w-9 items-center justify-center rounded text-[#8E9199] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
                  >
                    <ListPlus size={15} />
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 top-10 z-30 w-48 rounded-md border border-white/[0.12] bg-[#1A1D24] p-1.5 shadow-xl">
                      <p className="px-2 py-1 text-[11px] font-medium text-[#8E9199]">
                        Add to Playlist
                      </p>
                      {playlists.length === 0 ? (
                        <p className="px-2 py-2 text-xs text-[#6B6E76]">
                          No playlists created yet
                        </p>
                      ) : (
                        playlists.map((pl) => {
                          const assigned = song.playlistIds.includes(pl.id);
                          return (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => {
                                onAssignPlaylist(song, pl.id);
                                setPlaylistMenuSongId(null);
                              }}
                              className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs text-[#ECEAE4] hover:bg-white/[0.08]"
                            >
                              <span className="truncate">{pl.name}</span>
                              {assigned && <span className="text-[#E05A3F]">Added</span>}
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <a
                  href={song.audioUrl}
                  download={`${song.title.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'track'}.${
                    song.mimeType.includes('wav') ? 'wav' : 'mp3'
                  }`}
                  aria-label={`Download ${song.title}`}
                  className="hidden sm:flex h-9 w-9 items-center justify-center rounded text-[#8E9199] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
                >
                  <Download size={15} />
                </a>

                <button
                  type="button"
                  onClick={() => onDeleteSong(song)}
                  aria-label={`Delete ${song.title}`}
                  className="flex h-9 w-9 items-center justify-center rounded text-[#8E9199] hover:text-[#F87171] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

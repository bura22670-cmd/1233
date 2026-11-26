import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BookOpen,
  Disc3,
  Heart,
  Library,
  ListMusic,
  Loader2,
  Menu,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ComposeStudio } from './components/ComposeStudio';
import { CoverArt } from './components/CoverArt';
import { TrackInspector } from './components/TrackInspector';
import { TrackTable } from './components/TrackTable';
import { TransportBar, formatDuration } from './components/TransportBar';
import type { Playlist, Song } from './types';

type NavView =
  | { type: 'compose' }
  | { type: 'library' }
  | { type: 'favorites' }
  | { type: 'lyrics' }
  | { type: 'playlist'; playlistId: string };

type FormatFilter = 'all' | 'clip' | 'pro' | 'imported';

export default function App() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  const [navView, setNavView] = useState<NavView>({ type: 'compose' });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');

  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  // Playback state
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentSongId, setCurrentSongId] = useState<string | null>(null);
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);

  const loadLibrary = useCallback(async () => {
    setLoadingLibrary(true);
    setLibraryError(null);
    try {
      const res = await fetch('/api/songs');
      if (!res.ok) throw new Error('Failed to load song library.');
      const data = (await res.json()) as { songs: Song[]; playlists: Playlist[] };
      setSongs(data.songs ?? []);
      setPlaylists(data.playlists ?? []);
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : 'Unable to load library.');
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const currentSong = useMemo(
    () => songs.find((s) => s.id === currentSongId) ?? null,
    [songs, currentSongId]
  );

  const selectedSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) ?? null,
    [songs, selectedSongId]
  );

  const filteredSongs = useMemo(() => {
    let base = songs;
    if (navView.type === 'favorites') {
      base = base.filter((s) => s.favorite);
    } else if (navView.type === 'playlist') {
      base = base.filter((s) => s.playlistIds.includes(navView.playlistId));
    }

    if (formatFilter !== 'all') {
      base = base.filter((s) => s.mode === formatFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.genre.toLowerCase().includes(q) ||
          s.mood.toLowerCase().includes(q) ||
          s.prompt.toLowerCase().includes(q) ||
          s.lyrics.toLowerCase().includes(q)
      );
    }
    return base;
  }, [songs, navView, formatFilter, searchQuery]);

  // Sync volume & mute to audio element
  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const playSong = useCallback(
    (song: Song) => {
      const el = audioRef.current;
      if (!el) return;

      if (currentSongId === song.id) {
        if (el.paused) {
          el.play().catch(() => undefined);
        } else {
          el.pause();
        }
        return;
      }

      setCurrentSongId(song.id);
      setSelectedSongId(song.id);
      setCurrentTime(0);
      setDuration(song.durationSeconds || 0);
      el.src = song.audioUrl;
      el.load();
      el.play().catch(() => undefined);
    },
    [currentSongId]
  );

  const handleTogglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !currentSong) return;
    if (el.paused) {
      el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  }, [currentSong]);

  const handleNext = useCallback(() => {
    const queue = filteredSongs.length > 0 ? filteredSongs : songs;
    if (queue.length === 0) return;

    if (shuffle && queue.length > 1) {
      const candidates = queue.filter((s) => s.id !== currentSongId);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) playSong(next);
      return;
    }

    const idx = queue.findIndex((s) => s.id === currentSongId);
    const nextIdx = idx === -1 ? 0 : (idx + 1) % queue.length;
    playSong(queue[nextIdx]);
  }, [filteredSongs, songs, shuffle, currentSongId, playSong]);

  const handlePrev = useCallback(() => {
    const el = audioRef.current;
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const queue = filteredSongs.length > 0 ? filteredSongs : songs;
    if (queue.length === 0) return;
    const idx = queue.findIndex((s) => s.id === currentSongId);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    playSong(queue[prevIdx]);
  }, [filteredSongs, songs, currentSongId, playSong]);

  const handleSeek = useCallback((time: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = time;
    setCurrentTime(time);
  }, []);

  // Spacebar play/pause shortcut outside form fields
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
        return;
      }
      if (currentSong) {
        e.preventDefault();
        handleTogglePlay();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentSong, handleTogglePlay]);

  async function handleUpdateSong(
    songId: string,
    updates: Partial<Pick<Song, 'title' | 'lyrics' | 'favorite' | 'playlistIds' | 'durationSeconds'>>
  ) {
    const res = await fetch(`/api/songs/${songId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { song: Song };
    setSongs((prev) => prev.map((s) => (s.id === songId ? data.song : s)));
  }

  async function handleToggleFavorite(song: Song) {
    await handleUpdateSong(song.id, { favorite: !song.favorite });
  }

  async function handleAssignPlaylist(song: Song, playlistId: string) {
    const exists = song.playlistIds.includes(playlistId);
    const nextIds = exists
      ? song.playlistIds.filter((id) => id !== playlistId)
      : [...song.playlistIds, playlistId];
    await handleUpdateSong(song.id, { playlistIds: nextIds });
  }

  async function handleDeleteSong(song: Song) {
    const res = await fetch(`/api/songs/${song.id}`, { method: 'DELETE' });
    if (!res.ok) return;
    setSongs((prev) => prev.filter((s) => s.id !== song.id));
    if (selectedSongId === song.id) setSelectedSongId(null);
    if (currentSongId === song.id) {
      audioRef.current?.pause();
      setCurrentSongId(null);
      setIsPlaying(false);
    }
  }

  async function handleCreatePlaylist(e: FormEvent) {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const res = await fetch('/api/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newPlaylistName.trim() }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { playlist: Playlist };
    setPlaylists((prev) => [...prev, data.playlist]);
    setNewPlaylistName('');
    setCreatingPlaylist(false);
    setNavView({ type: 'playlist', playlistId: data.playlist.id });
  }

  async function handleDeletePlaylist(playlistId: string) {
    const res = await fetch(`/api/playlists/${playlistId}`, { method: 'DELETE' });
    if (!res.ok) return;
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    setSongs((prev) =>
      prev.map((s) => ({
        ...s,
        playlistIds: s.playlistIds.filter((id) => id !== playlistId),
      }))
    );
    if (navView.type === 'playlist' && navView.playlistId === playlistId) {
      setNavView({ type: 'library' });
    }
  }

  async function handleImportAudio(file: File) {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const audioBase64 = btoa(binary);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '');

    const res = await fetch('/api/songs/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: cleanTitle,
        audioBase64,
        mimeType: file.type || 'audio/mpeg',
      }),
    });
    const data = (await res.json()) as { song?: Song; error?: string };
    if (!res.ok || !data.song) {
      throw new Error(data.error || 'Import failed.');
    }
    setSongs((prev) => [data.song!, ...prev]);
    setNavView({ type: 'library' });
    playSong(data.song);
  }

  function handleSongCreated(song: Song) {
    setSongs((prev) => [song, ...prev]);
    setNavView({ type: 'library' });
    playSong(song);
  }

  const activePlaylist =
    navView.type === 'playlist'
      ? playlists.find((p) => p.id === navView.playlistId) ?? null
      : null;

  const pageTitle =
    navView.type === 'compose'
      ? 'Studio / Compose'
      : navView.type === 'library'
        ? 'Library / All Songs'
        : navView.type === 'favorites'
          ? 'Library / Favorites'
          : navView.type === 'lyrics'
            ? 'Studio / Lyrics Book'
            : `Playlist / ${activePlaylist?.name ?? 'Untitled'}`;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0E0F12] text-[#ECEAE4]">
      {/* Hidden Master Audio Element */}
      <audio
        ref={audioRef}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
        }}
        onLoadedMetadata={() => {
          const el = audioRef.current;
          if (!el || !currentSong) return;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDuration(el.duration);
            if (!currentSong.durationSeconds || Math.abs(currentSong.durationSeconds - el.duration) > 1) {
              handleUpdateSong(currentSong.id, {
                durationSeconds: Math.round(el.duration),
              });
            }
          }
        }}
        onEnded={() => {
          if (repeat && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => undefined);
            return;
          }
          handleNext();
        }}
      />

      {/* Upper Workspace Shell (Sidebar + Main Viewport) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#111317] p-5 md:flex">
          <div className="space-y-8 overflow-y-auto">
            {/* Single-Element Brand Mark */}
            <div className="px-2 pt-1">
              <a
                href="#compose"
                onClick={(e) => {
                  e.preventDefault();
                  setNavView({ type: 'compose' });
                }}
                className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
              >
                Cadence
              </a>
            </div>

            {/* Primary Navigation */}
            <nav aria-label="Primary navigation" className="space-y-1">
              <button
                type="button"
                onClick={() => setNavView({ type: 'compose' })}
                className={`flex min-h-[40px] w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  navView.type === 'compose'
                    ? 'bg-white/[0.08] text-white'
                    : 'text-[#9A9CA3] hover:bg-white/[0.04] hover:text-[#ECEAE4]'
                }`}
              >
                <Disc3 size={16} />
                Compose
              </button>

              <button
                type="button"
                onClick={() => setNavView({ type: 'library' })}
                className={`flex min-h-[40px] w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  navView.type === 'library'
                    ? 'bg-white/[0.08] text-white'
                    : 'text-[#9A9CA3] hover:bg-white/[0.04] hover:text-[#ECEAE4]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Library size={16} />
                  Song Library
                </span>
                <span className="font-mono text-xs tabular-nums text-[#6B6E76]">
                  {songs.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setNavView({ type: 'favorites' })}
                className={`flex min-h-[40px] w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  navView.type === 'favorites'
                    ? 'bg-white/[0.08] text-white'
                    : 'text-[#9A9CA3] hover:bg-white/[0.04] hover:text-[#ECEAE4]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Heart size={16} />
                  Favorites
                </span>
                <span className="font-mono text-xs tabular-nums text-[#6B6E76]">
                  {songs.filter((s) => s.favorite).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setNavView({ type: 'lyrics' })}
                className={`flex min-h-[40px] w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  navView.type === 'lyrics'
                    ? 'bg-white/[0.08] text-white'
                    : 'text-[#9A9CA3] hover:bg-white/[0.04] hover:text-[#ECEAE4]'
                }`}
              >
                <BookOpen size={16} />
                Lyrics Book
              </button>
            </nav>

            {/* Playlists */}
            <div className="space-y-2 border-t border-white/[0.08] pt-5">
              <div className="flex items-center justify-between px-2">
                <span className="text-xs font-medium text-[#8E9199]">Playlists</span>
                <button
                  type="button"
                  onClick={() => setCreatingPlaylist((v) => !v)}
                  aria-label="Create playlist"
                  className="flex h-7 w-7 items-center justify-center rounded text-[#8E9199] hover:bg-white/[0.06] hover:text-white"
                >
                  <Plus size={14} />
                </button>
              </div>

              {creatingPlaylist && (
                <form onSubmit={handleCreatePlaylist} className="space-y-2 px-1">
                  <input
                    type="text"
                    autoFocus
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="Playlist name..."
                    className="min-h-[36px] w-full rounded border border-white/15 bg-[#0E0F12] px-2.5 py-1 text-xs text-white placeholder-[#5F636B] focus:border-[#E05A3F] focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingPlaylist(false);
                        setNewPlaylistName('');
                      }}
                      className="px-2 py-1 text-xs text-[#8E9199] hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded bg-[#E05A3F] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#EA6A50]"
                    >
                      Create
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-1">
                {playlists.length === 0 && !creatingPlaylist ? (
                  <p className="px-3 py-1.5 text-xs text-[#5F636B]">
                    No playlists yet
                  </p>
                ) : (
                  playlists.map((pl) => {
                    const active =
                      navView.type === 'playlist' && navView.playlistId === pl.id;
                    return (
                      <div
                        key={pl.id}
                        className={`group flex min-h-[38px] items-center justify-between rounded-md px-3 py-1.5 text-sm transition-colors ${
                          active
                            ? 'bg-white/[0.08] text-white'
                            : 'text-[#9A9CA3] hover:bg-white/[0.04] hover:text-[#ECEAE4]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setNavView({ type: 'playlist', playlistId: pl.id })
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <ListMusic size={15} className="shrink-0" />
                          <span className="truncate">{pl.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlaylist(pl.id)}
                          aria-label={`Delete playlist ${pl.name}`}
                          className="hidden h-6 w-6 shrink-0 items-center justify-center rounded text-[#6B6E76] hover:text-[#F87171] group-hover:flex"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-white/[0.08] px-2 pt-4 text-xs text-[#6B6E76]">
            Spacebar toggles playback
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <div
              className="fixed inset-0 bg-black/70"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-50 flex w-72 flex-col justify-between border-r border-white/[0.08] bg-[#111317] p-5">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg font-bold text-white">Cadence</span>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    aria-label="Close navigation menu"
                    className="flex h-9 w-9 items-center justify-center rounded text-[#8E9199] hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <nav className="space-y-1">
                  {[
                    { key: 'compose', label: 'Compose', icon: Disc3, view: { type: 'compose' } as NavView },
                    { key: 'library', label: 'Song Library', icon: Library, view: { type: 'library' } as NavView },
                    { key: 'favorites', label: 'Favorites', icon: Heart, view: { type: 'favorites' } as NavView },
                    { key: 'lyrics', label: 'Lyrics Book', icon: BookOpen, view: { type: 'lyrics' } as NavView },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = navView.type === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setNavView(item.view);
                          setMobileNavOpen(false);
                        }}
                        className={`flex min-h-[44px] w-full items-center gap-3 rounded-md px-3 text-sm font-medium ${
                          active ? 'bg-white/[0.08] text-white' : 'text-[#9A9CA3]'
                        }`}
                      >
                        <Icon size={16} />
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Viewport */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top Workspace Bar */}
          <header className="flex h-14 md:h-16 shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0E0F12] px-4 md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-md text-[#9A9CA3] hover:text-white md:hidden"
              >
                <Menu size={18} />
              </button>
              <span className="truncate text-sm font-medium text-[#B8B6B0]">{pageTitle}</span>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {navView.type !== 'compose' && (
                <div className="relative hidden sm:block">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6E76]"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter songs, lyrics, genre..."
                    aria-label="Filter songs"
                    className="min-h-[38px] w-56 rounded-md border border-white/[0.08] bg-[#14161B] pl-8 pr-3 text-xs text-[#ECEAE4] placeholder-[#5F636B] focus:border-[#E05A3F] focus:outline-none lg:w-64"
                  />
                </div>
              )}

              {navView.type !== 'compose' && (
                <button
                  type="button"
                  onClick={() => setNavView({ type: 'compose' })}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#E05A3F] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#EA6A50] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Plus size={14} />
                  New Song
                </button>
              )}
            </div>
          </header>

          {/* Scrollable Main Area */}
          <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8">
            {navView.type === 'compose' ? (
              <ComposeStudio
                onSongCreated={handleSongCreated}
                onImportAudio={handleImportAudio}
              />
            ) : navView.type === 'lyrics' ? (
              <div className="mx-auto max-w-6xl space-y-6">
                <div className="flex items-baseline justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <h1 className="text-xl font-semibold text-white">Lyrics Book</h1>
                  <span className="font-mono text-xs tabular-nums text-[#8E9199]">
                    {filteredSongs.length} {filteredSongs.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                {filteredSongs.length === 0 ? (
                  <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-12 text-center">
                    <p className="text-sm text-[#8E9199]">
                      No songs with lyrics yet. Compose a vocal track to collect its lyric sheet here.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {filteredSongs.map((song) => (
                      <article
                        key={song.id}
                        className="flex flex-col justify-between gap-4 rounded-lg border border-white/[0.08] bg-[#14161B] p-5"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-3.5">
                            <div className="flex min-w-0 items-center gap-3">
                              <CoverArt
                                src={song.coverArtUrl}
                                alt={song.title}
                                className="h-11 w-11 shrink-0 rounded border border-white/[0.08]"
                                iconSize={16}
                              />
                              <div className="min-w-0">
                                <h2 className="truncate text-sm font-semibold text-white">
                                  {song.title}
                                </h2>
                                <p className="truncate text-xs text-[#8E9199]">
                                  {song.genre} · {song.mood}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => playSong(song)}
                              className="min-h-[36px] rounded-md border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-[#ECEAE4] hover:border-white/25 whitespace-nowrap shrink-0"
                            >
                              {currentSongId === song.id && isPlaying ? 'Pause' : 'Listen'}
                            </button>
                          </div>

                          <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#D8D6D0]">
                            {song.lyrics}
                          </pre>
                        </div>

                        <div className="flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs text-[#8E9199]">
                          <span>{song.mode === 'pro' ? 'Full Track' : song.mode === 'clip' ? '30s Clip' : 'Local Audio'}</span>
                          <span className="font-mono tabular-nums">
                            {formatDuration(song.durationSeconds)}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-6xl space-y-6">
                {/* Library Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h1 className="text-xl font-semibold text-white">
                      {navView.type === 'favorites'
                        ? 'Favorites'
                        : navView.type === 'playlist'
                          ? activePlaylist?.name ?? 'Playlist'
                          : 'Song Library'}
                    </h1>
                    <p className="text-xs text-[#8E9199]">
                      <span className="font-mono tabular-nums">{filteredSongs.length}</span>{' '}
                      {filteredSongs.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>

                  {/* Segmented Format Filter */}
                  <div className="inline-flex rounded-md border border-white/[0.08] bg-[#14161B] p-1">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'clip', label: '30s Clips' },
                        { id: 'pro', label: 'Full Tracks' },
                        { id: 'imported', label: 'Imported' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFormatFilter(tab.id)}
                        className={`min-h-[34px] rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          formatFilter === tab.id
                            ? 'bg-[#252932] text-white'
                            : 'text-[#8E9199] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {libraryError ? (
                  <div className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 p-4 text-sm text-[#FCA5A5]">
                    {libraryError}
                  </div>
                ) : loadingLibrary ? (
                  <div className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-[#14161B] p-8 text-sm text-[#8E9199]">
                    <Loader2 size={16} className="animate-spin" />
                    Loading your song library...
                  </div>
                ) : (
                  <div
                    className={`grid grid-cols-1 gap-6 ${
                      selectedSong ? 'xl:grid-cols-[minmax(0,1fr)_380px]' : ''
                    }`}
                  >
                    <TrackTable
                      songs={filteredSongs}
                      playlists={playlists}
                      currentSongId={currentSongId}
                      selectedSongId={selectedSongId}
                      isPlaying={isPlaying}
                      emptyTitle={
                        navView.type === 'favorites'
                          ? 'No favorite songs yet'
                          : navView.type === 'playlist'
                            ? 'This playlist is empty'
                            : 'Your song library is empty'
                      }
                      emptySubtitle={
                        navView.type === 'favorites'
                          ? 'Mark any generated or imported song with a heart to collect it here.'
                          : navView.type === 'playlist'
                            ? 'Use the playlist icon on any song in your library to add tracks here.'
                            : 'Generate your first original 30-second clip or full-length track with Lyria, or import an audio file.'
                      }
                      onPlaySong={playSong}
                      onSelectSong={(song) => setSelectedSongId(song.id)}
                      onToggleFavorite={handleToggleFavorite}
                      onAssignPlaylist={handleAssignPlaylist}
                      onDeleteSong={handleDeleteSong}
                      onGoToCompose={() => setNavView({ type: 'compose' })}
                    />

                    {selectedSong && (
                      <TrackInspector
                        song={selectedSong}
                        isCurrent={selectedSong.id === currentSongId}
                        isPlaying={isPlaying}
                        currentTime={currentTime}
                        duration={duration}
                        onPlayToggle={playSong}
                        onSeek={handleSeek}
                        onToggleFavorite={handleToggleFavorite}
                        onUpdateSong={handleUpdateSong}
                        onClose={() => setSelectedSongId(null)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Persistent Transport Deck */}
      <TransportBar
        currentSong={currentSong}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && muted) setMuted(false);
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onToggleRepeat={() => setRepeat((r) => !r)}
        onToggleFavorite={handleToggleFavorite}
        onOpenInspector={(song) => {
          setSelectedSongId(song.id);
          if (navView.type === 'compose' || navView.type === 'lyrics') {
            setNavView({ type: 'library' });
          }
        }}
      />
    </div>
  );
}

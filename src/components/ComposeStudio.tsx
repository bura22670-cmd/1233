import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Music,
  PenLine,
  Upload,
  X,
} from 'lucide-react';
import {
  COVER_OPTIONS,
  GENRE_CHOICES,
  MOOD_CHOICES,
  SONIC_PRESETS,
  STUDIO_HERO_IMAGE,
} from '../constants/presets';
import type { DraftConceptResponse, LyriaModelMode, Song } from '../types';
import { CoverArt } from './CoverArt';

interface ComposeStudioProps {
  onSongCreated: (song: Song) => void;
  onImportAudio: (file: File) => Promise<void>;
}

export function ComposeStudio({ onSongCreated, onImportAudio }: ComposeStudioProps) {
  const [modelMode, setModelMode] = useState<LyriaModelMode>('clip');
  const [instrumental, setInstrumental] = useState(false);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [lyricsText, setLyricsText] = useState('');
  const [genre, setGenre] = useState('Indie Folk');
  const [mood, setMood] = useState('Warm & Intimate');
  const [bpm, setBpm] = useState<string>('96');
  const [selectedCoverUrl, setSelectedCoverUrl] = useState<string>(COVER_OPTIONS[0].url);

  const [refImagePreview, setRefImagePreview] = useState<string | null>(null);
  const [refImageBase64, setRefImageBase64] = useState<string | null>(null);
  const [refImageMime, setRefImageMime] = useState<string | null>(null);

  const [isDrafting, setIsDrafting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioImportRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  function applyPreset(presetId: string) {
    const preset = SONIC_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTitle(preset.title);
    setPrompt(preset.prompt);
    setLyricsText(preset.lyrics);
    setGenre(preset.genre);
    setMood(preset.mood);
    setBpm(String(preset.bpm));
    setInstrumental(preset.instrumental);
    setSelectedCoverUrl(preset.coverArtUrl);
    setErrorMessage(null);
  }

  function handleReferenceImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) return;
      setRefImagePreview(result);
      setRefImageBase64(result.slice(commaIndex + 1));
      setRefImageMime(file.type || 'image/jpeg');
      setErrorMessage(null);
    };
    reader.readAsDataURL(file);
  }

  function clearReferenceImage() {
    setRefImagePreview(null);
    setRefImageBase64(null);
    setRefImageMime(null);
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  }

  async function handleDraftConcept() {
    const seed = prompt.trim() || title.trim() || `${mood} ${genre} song`;
    setIsDrafting(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/songs/draft-concept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: seed,
          genre,
          mood,
          instrumental,
        }),
      });
      const data = (await res.json()) as DraftConceptResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not draft song concept.');
      }
      if (data.title) setTitle(data.title);
      if (data.musicPrompt) setPrompt(data.musicPrompt);
      if (!instrumental && data.lyrics) setLyricsText(data.lyrics);
      if (data.genre) setGenre(data.genre);
      if (data.mood) setMood(data.mood);
      if (data.bpm) setBpm(String(data.bpm));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to draft song concept.');
    } finally {
      setIsDrafting(false);
    }
  }

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) {
      setErrorMessage('Describe the sound, instruments, or story of your song before generating.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const parsedBpm = bpm.trim() ? Number(bpm) : null;
      const res = await fetch('/api/songs/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || undefined,
          prompt: prompt.trim(),
          lyricsText: instrumental ? '' : lyricsText.trim(),
          instrumental,
          modelMode,
          genre,
          mood,
          bpm: parsedBpm && Number.isFinite(parsedBpm) ? parsedBpm : null,
          coverArtUrl: selectedCoverUrl,
          referenceImageBase64: refImageBase64 ?? undefined,
          referenceImageMimeType: refImageMime ?? undefined,
        }),
      });

      const data = (await res.json()) as { song?: Song; error?: string };
      if (!res.ok || !data.song) {
        throw new Error(data.error || 'Music generation failed.');
      }

      onSongCreated(data.song);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to generate music.');
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleLocalAudioSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    setErrorMessage(null);
    try {
      await onImportAudio(file);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not import audio file.');
    } finally {
      setIsImporting(false);
      if (audioImportRef.current) {
        audioImportRef.current.value = '';
      }
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 pb-10">
      {/* Studio Hero Banner */}
      <section className="relative overflow-hidden rounded-lg border border-white/[0.08] bg-[#16181D]">
        <img
          src={STUDIO_HERO_IMAGE}
          alt="Analog studio mixing console and upright piano"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E0F12] via-[#0E0F12]/85 to-[#0E0F12]/40" />
        <div className="relative flex flex-col justify-between gap-6 p-6 md:flex-row md:items-end md:p-8">
          <div className="max-w-xl space-y-2.5">
            <p className="text-xs font-medium tracking-wide text-[#E05A3F]">
              Song Studio · Lyria Audio Engine
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-white md:text-3xl [text-wrap:balance]">
              Compose original tracks from a musical idea, lyric sheet, or image.
            </h1>
            <p className="text-sm leading-relaxed text-[#B8B6B0]">
              Generate 30-second previews or full-length songs with synced lyrics, inspect decoded waveforms, and build your personal listening library.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <input
              ref={audioImportRef}
              type="file"
              accept="audio/*"
              onChange={handleLocalAudioSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => audioImportRef.current?.click()}
              disabled={isImporting}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 bg-[#16181D]/90 px-4 py-2 text-xs font-medium text-[#ECEAE4] hover:border-white/30 hover:bg-[#1E2128] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
            >
              {isImporting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              Import Audio File
            </button>
          </div>
        </div>
      </section>

      {/* Main Composer Grid */}
      <form onSubmit={handleGenerate} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left 7 cols: Musical Direction & Lyrics */}
        <div className="space-y-6 lg:col-span-7">
          {/* Format & Vocal Mode */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#8E9199]">Track Format</span>
              <div className="inline-flex rounded-md border border-white/[0.08] bg-[#14161B] p-1">
                <button
                  type="button"
                  onClick={() => setModelMode('clip')}
                  className={`min-h-[36px] rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                    modelMode === 'clip'
                      ? 'bg-[#ECEAE4] text-[#0E0F12]'
                      : 'text-[#9A9CA3] hover:text-white'
                  }`}
                >
                  Short Clip · 30s
                </button>
                <button
                  type="button"
                  onClick={() => setModelMode('pro')}
                  className={`min-h-[36px] rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                    modelMode === 'pro'
                      ? 'bg-[#ECEAE4] text-[#0E0F12]'
                      : 'text-[#9A9CA3] hover:text-white'
                  }`}
                >
                  Full Track
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#8E9199]">Arrangement</span>
              <div className="inline-flex rounded-md border border-white/[0.08] bg-[#14161B] p-1">
                <button
                  type="button"
                  onClick={() => setInstrumental(false)}
                  className={`min-h-[36px] rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                    !instrumental
                      ? 'bg-[#252932] text-white'
                      : 'text-[#9A9CA3] hover:text-white'
                  }`}
                >
                  With Vocals
                </button>
                <button
                  type="button"
                  onClick={() => setInstrumental(true)}
                  className={`min-h-[36px] rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                    instrumental
                      ? 'bg-[#252932] text-white'
                      : 'text-[#9A9CA3] hover:text-white'
                  }`}
                >
                  Instrumental
                </button>
              </div>
            </div>
          </div>

          {/* Title & Prompt */}
          <div className="space-y-4">
            <div>
              <label htmlFor="song-title" className="mb-1.5 block text-xs font-medium text-[#B8B6B0]">
                Song Title
              </label>
              <input
                id="song-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Optional — leave blank to derive from prompt"
                className="min-h-[42px] w-full rounded-md border border-white/[0.08] bg-[#14161B] px-3.5 py-2 text-sm text-[#ECEAE4] placeholder-[#5F636B] focus:border-[#E05A3F] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="song-prompt" className="text-xs font-medium text-[#B8B6B0]">
                  Musical Prompt &amp; Production Notes
                </label>
                <button
                  type="button"
                  onClick={handleDraftConcept}
                  disabled={isDrafting || isGenerating}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-[#E05A3F] hover:bg-[#E05A3F]/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
                >
                  {isDrafting ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <PenLine size={13} />
                  )}
                  Expand Idea &amp; Lyrics
                </button>
              </div>
              <textarea
                id="song-prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe instruments, groove, vocal tone, mix texture, or a brief idea to expand..."
                className="w-full rounded-md border border-white/[0.08] bg-[#14161B] px-3.5 py-3 text-sm leading-relaxed text-[#ECEAE4] placeholder-[#5F636B] focus:border-[#E05A3F] focus:outline-none"
              />
            </div>

            {!instrumental && (
              <div>
                <label htmlFor="song-lyrics" className="mb-1.5 block text-xs font-medium text-[#B8B6B0]">
                  Lyrics <span className="text-[#6B6E76]">(optional — leave empty for model-written lyrics)</span>
                </label>
                <textarea
                  id="song-lyrics"
                  rows={5}
                  value={lyricsText}
                  onChange={(e) => setLyricsText(e.target.value)}
                  placeholder={'[Verse 1]\nWrite custom lines or click "Expand Idea & Lyrics" above...'}
                  className="w-full rounded-md border border-white/[0.08] bg-[#14161B] px-3.5 py-3 text-sm leading-relaxed text-[#ECEAE4] placeholder-[#5F636B] focus:border-[#E05A3F] focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-sm text-[#FCA5A5]"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#F87171]" />
              <div className="space-y-1">
                <p className="font-medium text-white">Generation could not complete</p>
                <p className="text-xs leading-relaxed text-[#FECACA]">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Primary Submit Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="text-xs text-[#8E9199]">
              <span>Model: </span>
              <span className="font-mono text-[#B8B6B0]">
                {modelMode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview'}
              </span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span>{refImageBase64 ? 'Image + Text' : 'Text Prompt'}</span>
            </div>

            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex min-h-[44px] items-center justify-center gap-2.5 rounded-md bg-[#E05A3F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#EA6A50] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>
                    Generating {modelMode === 'pro' ? 'Full Track' : 'Clip'} (
                    <span className="font-mono tabular-nums">{elapsedSeconds}s</span>)
                  </span>
                </>
              ) : (
                <>
                  <Music size={16} />
                  <span>Generate {modelMode === 'pro' ? 'Full Song' : '30s Clip'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right 5 cols: Genre, Mood, Tempo & Visual Inspiration */}
        <div className="space-y-6 lg:col-span-5 lg:border-l lg:border-white/[0.08] lg:pl-8">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#B8B6B0]">Genre</span>
              <span className="text-xs text-[#8E9199]">{genre}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
              {GENRE_CHOICES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setGenre(item)}
                  className={`min-h-[38px] rounded border px-3 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                    genre === item
                      ? 'border-[#E05A3F] bg-[#E05A3F]/15 text-white'
                      : 'border-white/[0.08] bg-[#14161B] text-[#9A9CA3] hover:border-white/20 hover:text-white'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <div className="space-y-2 sm:col-span-2 lg:col-span-1">
              <span className="block text-xs font-medium text-[#B8B6B0]">Mood</span>
              <div className="grid grid-cols-2 gap-2">
                {MOOD_CHOICES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setMood(item)}
                    className={`min-h-[38px] rounded border px-3 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                      mood === item
                        ? 'border-[#ECEAE4] bg-[#ECEAE4]/10 text-white'
                        : 'border-white/[0.08] bg-[#14161B] text-[#9A9CA3] hover:border-white/20 hover:text-white'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="song-bpm" className="mb-1.5 block text-xs font-medium text-[#B8B6B0]">
                Target Tempo (BPM)
              </label>
              <input
                id="song-bpm"
                type="number"
                min={50}
                max={200}
                value={bpm}
                onChange={(e) => setBpm(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-white/[0.08] bg-[#14161B] px-3 py-2 font-mono text-sm tabular-nums text-[#ECEAE4] focus:border-[#E05A3F] focus:outline-none"
              />
            </div>
          </div>

          {/* Reference Image + Sleeve Artwork */}
          <div className="space-y-3 border-t border-white/[0.08] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#B8B6B0]">
                Cover Sleeve &amp; Visual Inspiration
              </span>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleReferenceImageChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-[#B8B6B0] hover:bg-white/[0.06] hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
              >
                <ImagePlus size={14} />
                Upload Image Prompt
              </button>
            </div>

            {refImagePreview ? (
              <div className="flex items-center gap-3 rounded-md border border-white/[0.1] bg-[#14161B] p-2.5">
                <img
                  src={refImagePreview}
                  alt="Uploaded reference visual"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-white">
                    Visual Inspiration Attached
                  </p>
                  <p className="text-[11px] text-[#8E9199]">
                    Lyria will compose audio inspired by this image and use it as cover art.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearReferenceImage}
                  aria-label="Remove uploaded reference image"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#8E9199] hover:text-white"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {COVER_OPTIONS.map((cover) => {
                  const active = selectedCoverUrl === cover.url;
                  return (
                    <button
                      key={cover.id}
                      type="button"
                      onClick={() => setSelectedCoverUrl(cover.url)}
                      className={`group overflow-hidden rounded-md border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F] ${
                        active
                          ? 'border-[#E05A3F] ring-1 ring-[#E05A3F]'
                          : 'border-white/[0.08] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <CoverArt
                        src={cover.url}
                        alt={cover.label}
                        className="aspect-square w-full"
                      />
                      <span className="block truncate px-2 py-1.5 text-[11px] font-medium text-[#ECEAE4]">
                        {cover.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </form>

      {/* Curated Sonic Starting Points */}
      <section className="space-y-4 border-t border-white/[0.08] pt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-base font-semibold text-white">Sonic Starting Points</h2>
          <p className="text-xs text-[#8E9199]">Select a studio blueprint to prefill the composer</p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {SONIC_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="group flex flex-col overflow-hidden rounded-md border border-white/[0.08] bg-[#14161B] text-left transition-colors hover:border-white/25 hover:bg-[#191C22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <CoverArt
                  src={preset.coverArtUrl}
                  alt={preset.title}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#14161B] via-transparent to-transparent" />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-[#8E9199]">
                    <span>{preset.genre}</span>
                    <span aria-hidden="true">·</span>
                    <span>{preset.mood}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{preset.bpm} BPM</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white">{preset.title}</h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#9A9CA3]">
                    {preset.prompt}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#E05A3F] group-hover:underline">
                  Load into composer
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

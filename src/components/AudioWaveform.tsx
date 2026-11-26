import { useEffect, useRef, useState } from 'react';

interface AudioWaveformProps {
  audioUrl: string;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (timeSeconds: number) => void;
}

const BAR_COUNT = 72;

export function AudioWaveform({
  audioUrl,
  currentTime,
  duration,
  isPlaying,
  onSeek,
}: AudioWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [peaks, setPeaks] = useState<number[]>(() =>
    Array.from({ length: BAR_COUNT }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin(i * 0.42)))
  );
  const [decoding, setDecoding] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function decodePeaks() {
      setDecoding(true);
      try {
        const res = await fetch(audioUrl, { signal: controller.signal });
        if (!res.ok) return;
        const buffer = await res.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        try {
          const decoded = await ctx.decodeAudioData(buffer);
          if (cancelled) return;
          const channel = decoded.getChannelData(0);
          const blockSize = Math.max(1, Math.floor(channel.length / BAR_COUNT));
          const computed: number[] = [];
          let maxPeak = 0.01;
          for (let i = 0; i < BAR_COUNT; i++) {
            const start = i * blockSize;
            let sum = 0;
            for (let j = 0; j < blockSize && start + j < channel.length; j++) {
              const val = Math.abs(channel[start + j]);
              if (val > sum) sum = val;
            }
            if (sum > maxPeak) maxPeak = sum;
            computed.push(sum);
          }
          const normalized = computed.map((v) => Math.max(0.12, Math.min(1, v / maxPeak)));
          if (!cancelled) {
            setPeaks(normalized);
          }
        } finally {
          await ctx.close().catch(() => undefined);
        }
      } catch {
        // Keep clean fallback waveform bars if aborted or decoding unsupported
      } finally {
        if (!cancelled) setDecoding(false);
      }
    }

    decodePeaks();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [audioUrl]);

  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  function handlePointerSeek(clientX: number) {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  }

  return (
    <div className="space-y-1.5">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Audio waveform scrubber"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration || 100)}
        aria-valuenow={Math.round(currentTime)}
        onClick={(e) => handlePointerSeek(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(Math.min(duration, currentTime + 5));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 5));
        }}
        className="group relative flex h-16 w-full cursor-pointer items-end gap-[3px] rounded-md border border-white/[0.07] bg-[#121419] px-3 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A3F]"
      >
        {peaks.map((peak, index) => {
          const barRatio = index / BAR_COUNT;
          const isPlayed = barRatio <= progress;
          const heightPct = Math.round(peak * 100);
          return (
            <div
              key={index}
              className="flex h-full flex-1 items-center justify-center"
            >
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full rounded-[1px] transition-colors duration-150 ${
                  isPlayed
                    ? 'bg-[#E05A3F]'
                    : isPlaying
                      ? 'bg-white/25 group-hover:bg-white/35'
                      : 'bg-white/15 group-hover:bg-white/30'
                }`}
              />
            </div>
          );
        })}
      </div>
      {decoding && (
        <p className="text-[11px] text-[#8E9199]">Analyzing audio waveform...</p>
      )}
    </div>
  );
}

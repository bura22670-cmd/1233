import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const COVERS_DIR = path.join(DATA_DIR, 'covers');
const SONGS_FILE = path.join(DATA_DIR, 'songs.json');
const PLAYLISTS_FILE = path.join(DATA_DIR, 'playlists.json');

fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(COVERS_DIR, { recursive: true });

interface SongRecord {
  id: string;
  title: string;
  prompt: string;
  lyrics: string;
  model: string;
  mode: 'clip' | 'pro' | 'imported';
  genre: string;
  mood: string;
  bpm: number | null;
  mimeType: string;
  audioFile: string;
  audioUrl: string;
  coverArtUrl: string;
  durationSeconds: number | null;
  favorite: boolean;
  playlistIds: string[];
  createdAt: string;
}

interface PlaylistRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(filePath: string, data: T): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function getSongs(): SongRecord[] {
  return readJsonFile<SongRecord[]>(SONGS_FILE, []);
}

function saveSongs(songs: SongRecord[]): void {
  writeJsonFile(SONGS_FILE, songs);
}

function getPlaylists(): PlaylistRecord[] {
  return readJsonFile<PlaylistRecord[]>(PLAYLISTS_FILE, []);
}

function savePlaylists(playlists: PlaylistRecord[]): void {
  writeJsonFile(PLAYLISTS_FILE, playlists);
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new HttpError(
      400,
      'Gemini API key is not configured. Please add a valid GEMINI_API_KEY in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof HttpError) {
    return { status: err.status, message: err.message };
  }

  const rawMsg = err instanceof Error ? err.message : String(err);
  const statusMatch = rawMsg.match(/\b(400|401|403|404|429|500|503)\b/);
  const statusCode = statusMatch ? Number(statusMatch[1]) : 500;

  if (
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('API_KEY_INVALID') ||
    statusCode === 403 ||
    statusCode === 401
  ) {
    return {
      status: 403,
      message:
        'Access denied or invalid API key. Lyria music models require a paid billing-enabled key — please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (rawMsg.includes('RESOURCE_EXHAUSTED') || statusCode === 429) {
    return {
      status: 429,
      message:
        'Rate limit or quota exceeded. Lyria music generation requires a paid-tier API key — please select a billing-enabled key in Settings > Secrets.',
    };
  }

  if (rawMsg.includes('NOT_FOUND') || statusCode === 404) {
    return {
      status: 404,
      message:
        'The requested music model was not found or is not available for this API key.',
    };
  }

  return {
    status: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
    message: rawMsg || 'An unexpected error occurred while calling Gemini.',
  };
}

function extensionFromMime(mimeType: string): string {
  const clean = mimeType.toLowerCase().split(';')[0].trim();
  switch (clean) {
    case 'audio/mpeg':
    case 'audio/mp3':
      return 'mp3';
    case 'audio/wav':
    case 'audio/x-wav':
      return 'wav';
    case 'audio/ogg':
      return 'ogg';
    case 'audio/flac':
      return 'flac';
    case 'audio/mp4':
    case 'audio/aac':
      return 'm4a';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/jpeg':
    case 'image/jpg':
    default:
      return 'jpg';
  }
}

function deriveTitleFromPrompt(prompt: string): string {
  const cleaned = prompt
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^generate\s+(a|an)\s+/i, '')
    .replace(/^(30-second|short|full-length)\s+/i, '');
  const words = cleaned.split(' ').slice(0, 5).join(' ');
  if (!words) return 'Untitled Session';
  return words.charAt(0).toUpperCase() + words.slice(1).replace(/[.,;:!?]+$/, '');
}

const DEFAULT_COVERS = [
  '/src/assets/images/album_nocturne_vinyl_1795700309162.jpg',
  '/src/assets/images/album_solstice_synth_1795700311454.jpg',
  '/src/assets/images/album_coastal_tape_1795700310673.jpg',
];

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // List songs & playlists
  app.get('/api/songs', (_req: Request, res: Response) => {
    const songs = getSongs().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const playlists = getPlaylists();
    res.json({ songs, playlists });
  });

  // Draft song concept & lyrics using gemini-4-hydrogen
  app.post('/api/songs/draft-concept', async (req: Request, res: Response) => {
    try {
      const { idea, genre, mood, instrumental } = req.body as {
        idea?: string;
        genre?: string;
        mood?: string;
        instrumental?: boolean;
      };

      if (!idea || typeof idea !== 'string' || !idea.trim()) {
        res.status(400).json({ error: 'Please enter a brief song idea first.' });
        return;
      }

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a cohesive song production blueprint based on this idea: "${idea.trim()}".
Preferred genre: ${genre?.trim() || 'auto-select best fit'}
Preferred mood: ${mood?.trim() || 'auto-select best fit'}
Instrumental only: ${instrumental ? 'Yes (no lyrics, write "Instrumental" for lyrics)' : 'No (write original structured verse/chorus lyrics)'}`,
        config: {
          systemInstruction:
            'You are an experienced record producer and songwriter. Return concise, evocative musical production direction suitable for an AI music generator (instruments, vocal timbre if vocal, groove, mix texture, dynamics) and clean lyrics.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'A memorable 2-4 word song title.',
              },
              musicPrompt: {
                type: Type.STRING,
                description:
                  'Detailed 2-3 sentence musical arrangement and production prompt describing instruments, groove, texture, and vocal character.',
              },
              lyrics: {
                type: Type.STRING,
                description:
                  'Structured song lyrics with [Verse] and [Chorus] sections, or "Instrumental" if instrumental.',
              },
              genre: {
                type: Type.STRING,
                description: 'Concise 1-2 word genre label.',
              },
              mood: {
                type: Type.STRING,
                description: 'Concise 1-2 word mood label.',
              },
              bpm: {
                type: Type.INTEGER,
                description: 'Suggested tempo in BPM between 60 and 180.',
              },
            },
            required: ['title', 'musicPrompt', 'lyrics', 'genre', 'mood', 'bpm'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = parseGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Generate music with Lyria (lyria-3-clip-preview or lyria-3-pro-preview)
  app.post('/api/songs/generate', async (req: Request, res: Response) => {
    try {
      const {
        title,
        prompt,
        lyricsText,
        instrumental,
        modelMode,
        genre,
        mood,
        bpm,
        coverArtUrl,
        referenceImageBase64,
        referenceImageMimeType,
      } = req.body as {
        title?: string;
        prompt?: string;
        lyricsText?: string;
        instrumental?: boolean;
        modelMode?: 'clip' | 'pro';
        genre?: string;
        mood?: string;
        bpm?: number | null;
        coverArtUrl?: string;
        referenceImageBase64?: string;
        referenceImageMimeType?: string;
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'A song prompt is required to generate music.' });
        return;
      }

      const ai = getGenAIClient();
      const mode: 'clip' | 'pro' = modelMode === 'pro' ? 'pro' : 'clip';
      const model = mode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

      const promptSegments: string[] = [
        mode === 'clip'
          ? 'Generate a 30-second musical track:'
          : 'Generate a full-length, cohesive song with dynamic arrangement:',
        prompt.trim(),
      ];

      if (genre?.trim()) promptSegments.push(`Genre: ${genre.trim()}.`);
      if (mood?.trim()) promptSegments.push(`Mood: ${mood.trim()}.`);
      if (bpm && Number.isFinite(bpm)) promptSegments.push(`Tempo: around ${Math.round(bpm)} BPM.`);

      if (instrumental) {
        promptSegments.push('Purely instrumental arrangement with no vocals.');
      } else if (lyricsText?.trim()) {
        promptSegments.push(`Perform these lyrics:\n${lyricsText.trim()}`);
      }

      const fullPrompt = promptSegments.join('\n');

      const contents =
        referenceImageBase64 && referenceImageMimeType
          ? {
              parts: [
                { text: fullPrompt },
                {
                  inlineData: {
                    data: referenceImageBase64,
                    mimeType: referenceImageMimeType,
                  },
                },
              ],
            }
          : fullPrompt;

      const streamResponse = await ai.models.generateContentStream({
        model,
        contents,
      });

      const audioChunks: Buffer[] = [];
      let generatedText = '';
      let mimeType = 'audio/mpeg';

      for await (const chunk of streamResponse) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (!parts) continue;
        for (const part of parts) {
          if (part.inlineData?.data) {
            if (audioChunks.length === 0 && part.inlineData.mimeType) {
              mimeType = part.inlineData.mimeType;
            }
            audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
          }
          if (part.text) {
            generatedText += part.text;
          }
        }
      }

      if (audioChunks.length === 0) {
        res.status(502).json({
          error:
            'Lyria completed the request without returning audio data. Try adjusting your prompt and generating again.',
        });
        return;
      }

      const id = crypto.randomUUID();
      const audioBuffer = Buffer.concat(audioChunks);
      const audioExt = extensionFromMime(mimeType);
      const audioFile = `${id}.${audioExt}`;
      fs.writeFileSync(path.join(AUDIO_DIR, audioFile), audioBuffer);

      let finalCoverUrl = coverArtUrl?.trim() || DEFAULT_COVERS[Math.floor(Math.random() * DEFAULT_COVERS.length)];
      if (referenceImageBase64 && referenceImageMimeType) {
        const coverExt = extensionFromMime(referenceImageMimeType);
        const coverFile = `${id}.${coverExt}`;
        fs.writeFileSync(path.join(COVERS_DIR, coverFile), Buffer.from(referenceImageBase64, 'base64'));
        finalCoverUrl = `/api/covers/${coverFile}`;
      }

      const finalLyrics =
        generatedText.trim() ||
        (instrumental ? 'Instrumental track' : lyricsText?.trim() || 'No lyrics metadata returned.');

      const song: SongRecord = {
        id,
        title: title?.trim() || deriveTitleFromPrompt(prompt),
        prompt: prompt.trim(),
        lyrics: finalLyrics,
        model,
        mode,
        genre: genre?.trim() || 'Original',
        mood: mood?.trim() || 'Studio',
        bpm: bpm && Number.isFinite(bpm) ? Math.round(bpm) : null,
        mimeType,
        audioFile,
        audioUrl: `/api/audio/${id}`,
        coverArtUrl: finalCoverUrl,
        durationSeconds: mode === 'clip' ? 30 : null,
        favorite: false,
        playlistIds: [],
        createdAt: new Date().toISOString(),
      };

      const songs = getSongs();
      songs.unshift(song);
      saveSongs(songs);

      res.status(201).json({ song });
    } catch (err) {
      const { status, message } = parseGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Import user's local audio file into library
  app.post('/api/songs/import', (req: Request, res: Response) => {
    try {
      const { title, genre, mood, audioBase64, mimeType, durationSeconds, coverArtUrl } = req.body as {
        title?: string;
        genre?: string;
        mood?: string;
        audioBase64?: string;
        mimeType?: string;
        durationSeconds?: number | null;
        coverArtUrl?: string;
      };

      if (!audioBase64 || !mimeType) {
        res.status(400).json({ error: 'Audio data and MIME type are required.' });
        return;
      }

      const id = crypto.randomUUID();
      const ext = extensionFromMime(mimeType);
      const audioFile = `${id}.${ext}`;
      fs.writeFileSync(path.join(AUDIO_DIR, audioFile), Buffer.from(audioBase64, 'base64'));

      const song: SongRecord = {
        id,
        title: title?.trim() || 'Imported Track',
        prompt: 'Imported audio file',
        lyrics: 'No lyrics attached.',
        model: 'Local Import',
        mode: 'imported',
        genre: genre?.trim() || 'Imported',
        mood: mood?.trim() || 'Personal',
        bpm: null,
        mimeType,
        audioFile,
        audioUrl: `/api/audio/${id}`,
        coverArtUrl: coverArtUrl?.trim() || DEFAULT_COVERS[Math.floor(Math.random() * DEFAULT_COVERS.length)],
        durationSeconds: durationSeconds ?? null,
        favorite: false,
        playlistIds: [],
        createdAt: new Date().toISOString(),
      };

      const songs = getSongs();
      songs.unshift(song);
      saveSongs(songs);

      res.status(201).json({ song });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to import track.' });
    }
  });

  // Stream audio with HTTP Range support for scrubbing
  app.get('/api/audio/:id', (req: Request, res: Response) => {
    const songs = getSongs();
    const song = songs.find((s) => s.id === req.params.id);
    if (!song) {
      res.status(404).json({ error: 'Track not found.' });
      return;
    }

    const filePath = path.join(AUDIO_DIR, song.audioFile);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Audio file missing on disk.' });
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const range = req.headers.range;

    if (range) {
      const match = range.match(/bytes=(\d+)-(\d*)/);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        if (start >= total || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': song.mimeType || 'audio/mpeg',
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }

    res.writeHead(200, {
      'Accept-Ranges': 'bytes',
      'Content-Length': total,
      'Content-Type': song.mimeType || 'audio/mpeg',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  // Serve uploaded cover art
  app.get('/api/covers/:filename', (req: Request, res: Response) => {
    const safeName = path.basename(req.params.filename);
    const filePath = path.join(COVERS_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    res.sendFile(filePath);
  });

  // Update song metadata (favorite, title, lyrics, playlists, durationSeconds)
  app.patch('/api/songs/:id', (req: Request, res: Response) => {
    const songs = getSongs();
    const index = songs.findIndex((s) => s.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Song not found.' });
      return;
    }

    const body = req.body as Partial<SongRecord>;
    const current = songs[index];
    const updated: SongRecord = {
      ...current,
      title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : current.title,
      lyrics: typeof body.lyrics === 'string' ? body.lyrics : current.lyrics,
      genre: typeof body.genre === 'string' ? body.genre : current.genre,
      mood: typeof body.mood === 'string' ? body.mood : current.mood,
      favorite: typeof body.favorite === 'boolean' ? body.favorite : current.favorite,
      durationSeconds:
        typeof body.durationSeconds === 'number' && Number.isFinite(body.durationSeconds)
          ? body.durationSeconds
          : current.durationSeconds,
      playlistIds: Array.isArray(body.playlistIds) ? body.playlistIds : current.playlistIds,
    };

    songs[index] = updated;
    saveSongs(songs);
    res.json({ song: updated });
  });

  // Delete song
  app.delete('/api/songs/:id', (req: Request, res: Response) => {
    const songs = getSongs();
    const target = songs.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Song not found.' });
      return;
    }

    const audioPath = path.join(AUDIO_DIR, target.audioFile);
    if (fs.existsSync(audioPath)) {
      fs.unlinkSync(audioPath);
    }

    if (target.coverArtUrl.startsWith('/api/covers/')) {
      const coverName = path.basename(target.coverArtUrl);
      const coverPath = path.join(COVERS_DIR, coverName);
      if (fs.existsSync(coverPath)) {
        fs.unlinkSync(coverPath);
      }
    }

    saveSongs(songs.filter((s) => s.id !== req.params.id));
    res.json({ deleted: true, id: req.params.id });
  });

  // Playlists CRUD
  app.post('/api/playlists', (req: Request, res: Response) => {
    const { name, description } = req.body as { name?: string; description?: string };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Playlist name is required.' });
      return;
    }
    const playlist: PlaylistRecord = {
      id: crypto.randomUUID(),
      name: name.trim(),
      description: description?.trim() || '',
      createdAt: new Date().toISOString(),
    };
    const playlists = getPlaylists();
    playlists.push(playlist);
    savePlaylists(playlists);
    res.status(201).json({ playlist });
  });

  app.delete('/api/playlists/:id', (req: Request, res: Response) => {
    const playlists = getPlaylists();
    const filtered = playlists.filter((p) => p.id !== req.params.id);
    savePlaylists(filtered);

    const songs = getSongs().map((s) => ({
      ...s,
      playlistIds: s.playlistIds.filter((pid) => pid !== req.params.id),
    }));
    saveSongs(songs);
    res.json({ deleted: true });
  });

  // Vite dev middleware or production static serving
  const isViteDev = process.env.VITE_DEV === 'true';
  const distDir = path.resolve(__dirname, 'dist');

  if (isViteDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

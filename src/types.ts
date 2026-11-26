export type LyriaModelMode = 'clip' | 'pro';

export interface Song {
  id: string;
  title: string;
  prompt: string;
  lyrics: string;
  model: string;
  mode: LyriaModelMode | 'imported';
  genre: string;
  mood: string;
  bpm: number | null;
  mimeType: string;
  audioUrl: string;
  coverArtUrl: string;
  durationSeconds: number | null;
  favorite: boolean;
  playlistIds: string[];
  createdAt: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface DraftConceptResponse {
  title: string;
  musicPrompt: string;
  lyrics: string;
  genre: string;
  mood: string;
  bpm: number;
}

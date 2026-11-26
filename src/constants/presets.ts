export const STUDIO_HERO_IMAGE = '/src/assets/images/studio_hero_backdrop_1795700310324.jpg';

export const COVER_OPTIONS = [
  {
    id: 'nocturne-vinyl',
    label: 'Resonance Sleeve',
    url: '/src/assets/images/album_nocturne_vinyl_1795700309162.jpg',
  },
  {
    id: 'solstice-synth',
    label: 'Analog Console',
    url: '/src/assets/images/album_solstice_synth_1795700311454.jpg',
  },
  {
    id: 'coastal-tape',
    label: 'Reel-to-Reel',
    url: '/src/assets/images/album_coastal_tape_1795700310673.jpg',
  },
] as const;

export interface SonicPreset {
  id: string;
  title: string;
  genre: string;
  mood: string;
  bpm: number;
  instrumental: boolean;
  coverArtUrl: string;
  prompt: string;
  lyrics: string;
}

export const SONIC_PRESETS: SonicPreset[] = [
  {
    id: 'nocturne-velvet',
    title: 'Midnight Velvet Brass',
    genre: 'Neo-Soul',
    mood: 'Warm & Intimate',
    bpm: 84,
    instrumental: false,
    coverArtUrl: '/src/assets/images/album_nocturne_vinyl_1795700309162.jpg',
    prompt:
      'Warm analog neo-soul groove with dusty Rhodes electric piano chords, deep pocket upright bass, brushed snare drums, muted flugelhorn swells, and soulful intimate lead vocals recorded on vintage ribbon microphones.',
    lyrics:
      '[Verse 1]\nAmber streetlight on the avenue glass\nSlow spinning vinyl while the midnight hours pass\n[Chorus]\nHold the cadence, let the low end breathe\nEvery quiet note is everything we need',
  },
  {
    id: 'solstice-modular',
    title: 'Subharmonic Drift',
    genre: 'Electronic',
    mood: 'Hypnotic',
    bpm: 118,
    instrumental: true,
    coverArtUrl: '/src/assets/images/album_solstice_synth_1795700311454.jpg',
    prompt:
      'Melodic analog synthesizer composition with warm Moog bass arpeggios, shimmering tape-delayed Juno pads, crisp modular percussion, and evolving filter sweeps building into a spacious harmonic climax.',
    lyrics: '',
  },
  {
    id: 'coastal-reel',
    title: 'Paper Lanterns at Dawn',
    genre: 'Indie Folk',
    mood: 'Nostalgic',
    bpm: 96,
    instrumental: false,
    coverArtUrl: '/src/assets/images/album_coastal_tape_1795700310673.jpg',
    prompt:
      'Intimate acoustic indie folk track recorded live to reel-to-reel tape, featuring fingerpicked parlor guitar, warm upright piano, subtle cello harmonics, soft shaker groove, and earnest dual-tracked vocals.',
    lyrics:
      '[Verse 1]\nCoffee cooling by the window frame\nEvery morning sounds a little less the same\n[Chorus]\nCarry the echo down the cedar lane\nWait for the sunlight after coastal rain',
  },
];

export const GENRE_CHOICES = [
  'Indie Folk',
  'Neo-Soul',
  'Electronic',
  'Ambient',
  'Jazz',
  'Cinematic',
  'Lo-Fi',
  'Alt Rock',
];

export const MOOD_CHOICES = [
  'Warm & Intimate',
  'Melancholic',
  'Uplifting',
  'Hypnotic',
  'Nocturnal',
  'Energetic',
];

import { Song, TimedLyric } from '../types';

export interface LyricsFetchResult {
  lyrics: TimedLyric[];
  plainLyrics: string;
  isSynced: boolean;
  source: 'catalog' | 'lrclib' | 'lyrics.ovh' | 'custom' | 'none';
}

const CACHE_KEY = 'claichy_lyrics_cache_v1';
const memoryCache = new Map<string, LyricsFetchResult>();

function getCacheKey(song: Song): string {
  const idPart = song.youtubeId ? `yt:${song.youtubeId}` : `id:${song.id}`;
  return `${idPart}::${song.title.toLowerCase().trim()}`;
}

function loadPersistedCache(): Record<string, LyricsFetchResult> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LyricsFetchResult>;
  } catch {
    return {};
  }
}

function saveToCache(key: string, value: LyricsFetchResult) {
  memoryCache.set(key, value);
  try {
    const current = loadPersistedCache();
    const keys = Object.keys(current);
    // Keep cache bounded to 80 songs so localStorage stays light
    if (keys.length >= 80) {
      delete current[keys[0]];
    }
    current[key] = value;
    localStorage.setItem(CACHE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedLyrics(song: Song): LyricsFetchResult | null {
  const key = getCacheKey(song);
  if (memoryCache.has(key)) {
    return memoryCache.get(key)!;
  }
  const persisted = loadPersistedCache();
  if (persisted[key]) {
    memoryCache.set(key, persisted[key]);
    return persisted[key];
  }
  return null;
}

export function saveCustomLyrics(song: Song, rawText: string): LyricsFetchResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const duration = song.duration > 20 ? song.duration : 210;
  const startOffset = 4;
  const usable = Math.max(duration - 8, lines.length * 3);
  const step = lines.length > 0 ? usable / lines.length : 4;

  const timed: TimedLyric[] = lines.map((text, idx) => ({
    time: Math.round(startOffset + idx * step),
    text,
  }));

  const result: LyricsFetchResult = {
    lyrics: timed,
    plainLyrics: lines.join('\n'),
    isSynced: false,
    source: 'custom',
  };

  saveToCache(getCacheKey(song), result);
  return result;
}

export async function fetchLyricsForSong(
  song: Song,
  overrideQuery?: { title: string; artist: string }
): Promise<LyricsFetchResult> {
  const key = getCacheKey(song);

  if (!overrideQuery) {
    const cached = getCachedLyrics(song);
    if (cached && cached.lyrics.length > 0) {
      return cached;
    }
  }

  const title = overrideQuery?.title ?? song.title;
  const artist = overrideQuery?.artist ?? song.artist;

  try {
    const params = new URLSearchParams({
      title,
      artist,
      duration: String(song.duration || 210),
    });
    if (song.youtubeId) {
      params.set('youtubeId', song.youtubeId);
    }

    const res = await fetch(`/api/lyrics?${params.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as LyricsFetchResult;
      if (data && Array.isArray(data.lyrics) && data.lyrics.length > 0) {
        saveToCache(key, data);
        return data;
      }
    }
  } catch (err) {
    console.warn('Lyrics API lookup failed:', err);
  }

  if (song.lyrics && song.lyrics.length > 0) {
    return {
      lyrics: song.lyrics,
      plainLyrics: song.lyrics.map((l) => l.text).join('\n'),
      isSynced: true,
      source: 'catalog',
    };
  }

  return {
    lyrics: [],
    plainLyrics: '',
    isSynced: false,
    source: 'none',
  };
}

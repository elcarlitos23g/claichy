interface TimedLyric {
  time: number;
  text: string;
}

function cleanTrackMeta(rawTitle: string, rawArtist: string) {
  let artist = (rawArtist || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\bOfficial\b/gi, '')
    .trim();

  let title = (rawTitle || '')
    .replace(/\[[^\]]*(official|video|audio|lyric|letra|visualizer|live|en vivo|hd|4k|hq|remaster)[^\]]*\]/gi, '')
    .replace(/\([^)]*(official|video|audio|lyric|letra|visualizer|live|en vivo|hd|4k|hq|remaster)[^)]*\)/gi, '')
    .replace(/\b(official music video|official video|official audio|video oficial|audio oficial|lyric video|con letra)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // If YouTube title is in "Artist - Song Title" format, extract clean parts
  const dashSplit = title.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    const possibleArtist = dashSplit[0].trim();
    const possibleTitle = dashSplit.slice(1).join(' - ').trim();
    if (possibleArtist && possibleTitle) {
      if (!artist || artist.toLowerCase().includes('youtube') || artist.toLowerCase() === 'artista') {
        artist = possibleArtist;
      } else if (possibleArtist.toLowerCase().includes(artist.toLowerCase()) || artist.toLowerCase().includes(possibleArtist.toLowerCase())) {
        artist = possibleArtist;
      }
      title = possibleTitle;
    }
  }

  // Strip featured artists for looser search matching
  const baseTitle = title
    .replace(/\((feat\.|ft\.|con)\s+[^)]+\)/gi, '')
    .replace(/\b(feat\.|ft\.)\s+.+$/gi, '')
    .trim();

  const baseArtist = artist
    .split(/\s*(?:ft\.|feat\.|&|,| x )\s*/i)[0]
    .trim();

  return {
    title: baseTitle || title,
    artist: baseArtist || artist,
    fullTitle: title,
    fullArtist: artist,
  };
}

function parseLrcLyrics(lrc: string): TimedLyric[] {
  const lines = lrc.split(/\r?\n/);
  const parsed: TimedLyric[] = [];

  for (const line of lines) {
    const matches = [...line.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
    if (matches.length === 0) continue;
    const text = line.replace(/\[[^\]]+\]/g, '').trim();
    if (!text) continue;

    for (const m of matches) {
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const frac = m[3] ? Number(`0.${m[3]}`) : 0;
      const time = Math.round((mins * 60 + secs + frac) * 10) / 10;
      parsed.push({ time, text });
    }
  }

  return parsed.sort((a, b) => a.time - b.time);
}

function plainToTimedLyrics(plain: string, durationSec: number): TimedLyric[] {
  const lines = plain
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];
  const safeDuration = durationSec > 25 ? durationSec : Math.max(180, lines.length * 4);
  const startOffset = 5;
  const span = Math.max(safeDuration - 10, lines.length * 2.5);
  const step = span / lines.length;

  return lines.map((text, idx) => ({
    time: Math.round(startOffset + idx * step),
    text,
  }));
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 5500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ClaichyAudioStudio/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: any, res: any) {
  let rawTitle = String(req.query?.title || '').trim();
  let rawArtist = String(req.query?.artist || '').trim();
  const youtubeId = String(req.query?.youtubeId || '').trim();
  const duration = Number(req.query?.duration) || 210;

  // Resolve real title/artist from YouTube oEmbed if pasted URL used generic title
  if (
    youtubeId &&
    (!rawTitle ||
      rawTitle.startsWith('YouTube Stream') ||
      rawArtist === 'Artista Oficial' ||
      rawArtist === 'Artista Oficial YouTube')
  ) {
    const oembed = await fetchJsonWithTimeout(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}&format=json`,
      3500
    );
    if (oembed?.title) {
      rawTitle = oembed.title;
      rawArtist = oembed.author_name || rawArtist;
    }
  }

  if (!rawTitle && !rawArtist) {
    return res.status(200).json({ lyrics: [], plainLyrics: '', isSynced: false, source: 'none' });
  }

  const { title, artist, fullTitle, fullArtist } = cleanTrackMeta(rawTitle, rawArtist);

  // 1. Try exact lrclib.net /api/get
  if (title && artist) {
    const getUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
    const exact = await fetchJsonWithTimeout(getUrl);
    if (exact && (exact.syncedLyrics || exact.plainLyrics)) {
      if (exact.syncedLyrics) {
        const parsed = parseLrcLyrics(exact.syncedLyrics);
        if (parsed.length > 0) {
          return res.status(200).json({
            lyrics: parsed,
            plainLyrics: exact.plainLyrics || parsed.map((l) => l.text).join('\n'),
            isSynced: true,
            source: 'lrclib',
          });
        }
      }
      if (exact.plainLyrics) {
        const timed = plainToTimedLyrics(exact.plainLyrics, exact.duration || duration);
        if (timed.length > 0) {
          return res.status(200).json({
            lyrics: timed,
            plainLyrics: exact.plainLyrics,
            isSynced: false,
            source: 'lrclib',
          });
        }
      }
    }
  }

  // 2. Try lrclib.net /api/search with progressively broader queries
  const searchQueries = Array.from(
    new Set(
      [
        artist && title ? `${artist} ${title}` : '',
        fullArtist && fullTitle ? `${fullArtist} ${fullTitle}` : '',
        title,
      ].filter(Boolean)
    )
  );

  for (const q of searchQueries) {
    const results = await fetchJsonWithTimeout(
      `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`
    );
    if (Array.isArray(results) && results.length > 0) {
      const candidates = results.filter((r: any) => !r.instrumental && (r.syncedLyrics || r.plainLyrics));
      if (candidates.length > 0) {
        candidates.sort((a: any, b: any) => {
          const aSynced = a.syncedLyrics ? 1 : 0;
          const bSynced = b.syncedLyrics ? 1 : 0;
          if (aSynced !== bSynced) return bSynced - aSynced;
          const aDiff = Math.abs((a.duration || duration) - duration);
          const bDiff = Math.abs((b.duration || duration) - duration);
          return aDiff - bDiff;
        });

        const best = candidates[0];
        if (best.syncedLyrics) {
          const parsed = parseLrcLyrics(best.syncedLyrics);
          if (parsed.length > 0) {
            return res.status(200).json({
              lyrics: parsed,
              plainLyrics: best.plainLyrics || parsed.map((l) => l.text).join('\n'),
              isSynced: true,
              source: 'lrclib',
            });
          }
        }
        if (best.plainLyrics) {
          const timed = plainToTimedLyrics(best.plainLyrics, best.duration || duration);
          if (timed.length > 0) {
            return res.status(200).json({
              lyrics: timed,
              plainLyrics: best.plainLyrics,
              isSynced: false,
              source: 'lrclib',
            });
          }
        }
      }
    }
  }

  // 3. Fallback: lyrics.ovh
  if (artist && title) {
    const ovh = await fetchJsonWithTimeout(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
      4500
    );
    if (ovh?.lyrics) {
      const timed = plainToTimedLyrics(ovh.lyrics, duration);
      if (timed.length > 0) {
        return res.status(200).json({
          lyrics: timed,
          plainLyrics: ovh.lyrics,
          isSynced: false,
          source: 'lyrics.ovh',
        });
      }
    }
  }

  return res.status(200).json({
    lyrics: [],
    plainLyrics: '',
    isSynced: false,
    source: 'none',
  });
}

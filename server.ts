import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import lyricsHandler from './api/lyrics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json());

function sendDownloadAsset(res: express.Response, fileName: string, downloadName: string) {
  const candidates = [
    path.resolve(__dirname, 'public', fileName),
    path.resolve(__dirname, 'dist', fileName),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    return res.status(404).json({ error: `Archivo no encontrado: ${fileName}` });
  }
  return res.download(found, downloadName);
}

// API Route: Download complete project ZIP to upload to GitHub
app.get('/api/download-zip', (_req, res) => {
  sendDownloadAsset(res, 'claichy-source.zip', 'claichy-app.zip');
});

// API Route: Download single standalone portable HTML file for pendrive (double-click to open)
app.get('/api/download-portable', (_req, res) => {
  sendDownloadAsset(res, 'Claichy-Portable.html', 'Claichy-Abrir-Aqui.html');
});

// API Route: Download complete pendrive presentation pack (Portable HTML + Launcher + Source code)
app.get('/api/download-pendrive', (_req, res) => {
  sendDownloadAsset(res, 'Claichy-Pendrive-Profesor.zip', 'Claichy-Pendrive-Profesor.zip');
});

// SEO files served cleanly with explicit content types
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain; charset=utf-8');
  res.send('User-agent: *\nAllow: /\n\nSitemap: https://claichy-1.onrender.com/sitemap.xml\n');
});

app.get('/sitemap.xml', (_req, res) => {
  res.type('application/xml; charset=utf-8');
  res.send(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      '  <url>\n' +
      '    <loc>https://claichy-1.onrender.com/</loc>\n' +
      '    <lastmod>2026-12-10</lastmod>\n' +
      '    <changefreq>weekly</changefreq>\n' +
      '    <priority>1.0</priority>\n' +
      '  </url>\n' +
      '</urlset>\n'
  );
});

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true, service: 'claichy' });
});

// API Route: Real-time synced & plain lyrics for any song
app.get('/api/lyrics', async (req, res) => {
  await lyricsHandler(req, res);
});

// API Route: Live real-time YouTube music search for ALL artists in the world
app.get('/api/search', async (req, res) => {
  const query = (req.query.q as string) || '';
  if (!query.trim()) {
    return res.json({ songs: [] });
  }

  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query + ' music audio')}`;
    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      },
    });

    const html = await response.text();
    const match =
      html.match(/var ytInitialData = ({.*?});<\/script>/s) ||
      html.match(/ytInitialData\s*=\s*({.+?});/);

    if (!match) {
      return res.json({ songs: [] });
    }

    const data = JSON.parse(match[1]);
    const sectionList =
      data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

    const items: any[] = [];
    for (const section of sectionList) {
      const contents = section.itemSectionRenderer?.contents || [];
      for (const item of contents) {
        if (item.videoRenderer) {
          items.push(item.videoRenderer);
        }
      }
    }

    const parseDuration = (str?: string) => {
      if (!str) return 210;
      const parts = str.split(':').map(Number);
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      return 210;
    };

    const songs = items.slice(0, 20).map((vr: any, idx: number) => {
      const videoId = vr.videoId;
      const rawTitle = vr.title?.runs?.map((r: any) => r.text).join('') || 'Canción de YouTube';
      const channel = vr.ownerText?.runs?.[0]?.text || 'Artista';
      const durationStr = vr.lengthText?.simpleText;
      const duration = parseDuration(durationStr);
      const thumbnail =
        vr.thumbnail?.thumbnails?.[vr.thumbnail.thumbnails.length - 1]?.url ||
        `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

      // Clean up common YouTube video title clutter (e.g. [Official Music Video], (Official Video), etc.)
      const cleanTitle = rawTitle
        .replace(/\[official (music )?video\]/gi, '')
        .replace(/\(official (music )?video\)/gi, '')
        .replace(/\(video oficial\)/gi, '')
        .replace(/\[video oficial\]/gi, '')
        .replace(/\(audio oficial\)/gi, '')
        .replace(/\[audio oficial\]/gi, '')
        .replace(/\(visualizer\)/gi, '')
        .replace(/\[visualizer\]/gi, '')
        .replace(/\(lyric video\)/gi, '')
        .replace(/\[lyric video\]/gi, '')
        .trim();

      return {
        id: `yt-live-${videoId}-${idx}`,
        title: cleanTitle || rawTitle,
        artist: channel,
        album: 'YouTube Music Oficial',
        duration,
        youtubeId: videoId,
        coverUrl: thumbnail,
        genre: 'YouTube Direct',
        musicalKey: 'Am',
        bpm: 120,
      };
    });

    return res.json({ songs });
  } catch (error) {
    console.error('Error fetching YouTube search:', error);
    return res.status(500).json({ error: 'Search failed', songs: [] });
  }
});

// Vite middlewares in dev or static files in production
if (!isProd) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.resolve(__dirname, 'dist')));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Claichy server running on http://localhost:${PORT}`);
});

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Mic2,
  Disc3,
  Sparkles,
  Loader2,
  Search,
  Edit3,
  Check,
} from 'lucide-react';
import { Song, TimedLyric } from '../types';
import {
  fetchLyricsForSong,
  getCachedLyrics,
  saveCustomLyrics,
} from '../services/lyricsService';

interface LyricsViewProps {
  currentTrack: Song | null;
  currentTime: number;
  onSeek: (seconds: number) => void;
  onClose: () => void;
}

export const LyricsView: React.FC<LyricsViewProps> = ({
  currentTrack,
  currentTime,
  onSeek,
  onClose,
}) => {
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [lyrics, setLyrics] = useState<TimedLyric[]>([]);
  const [isSynced, setIsSynced] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [showManualSearch, setShowManualSearch] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualArtist, setManualArtist] = useState('');

  const [isEditingLyrics, setIsEditingLyrics] = useState(false);
  const [customLyricsDraft, setCustomLyricsDraft] = useState('');

  useEffect(() => {
    let cancelled = false;

    if (!currentTrack) {
      setLyrics([]);
      setIsLoading(false);
      return;
    }

    setShowManualSearch(false);
    setIsEditingLyrics(false);
    setManualTitle(currentTrack.title);
    setManualArtist(currentTrack.artist);

    const cached = getCachedLyrics(currentTrack);
    if (cached && cached.lyrics.length > 0) {
      setLyrics(cached.lyrics);
      setIsSynced(cached.isSynced);
      setIsLoading(false);
      return;
    }

    // Show catalog snippet immediately while fetching full synced lyrics if snippet is short
    const initialLyrics = currentTrack.lyrics || [];
    setLyrics(initialLyrics);
    setIsSynced(initialLyrics.length > 0);

    if (initialLyrics.length >= 12) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    fetchLyricsForSong(currentTrack).then((res) => {
      if (cancelled) return;
      if (res.lyrics.length > initialLyrics.length) {
        setLyrics(res.lyrics);
        setIsSynced(res.isSynced);
      } else if (initialLyrics.length === 0) {
        setLyrics([]);
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [currentTrack]);

  let activeIndex = -1;
  for (let i = 0; i < lyrics.length; i++) {
    if (currentTime >= lyrics[i].time) {
      activeIndex = i;
    } else {
      break;
    }
  }

  useEffect(() => {
    if (activeLineRef.current && containerRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex]);

  const handleManualSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTrack || !manualTitle.trim()) return;
    setIsLoading(true);
    const res = await fetchLyricsForSong(currentTrack, {
      title: manualTitle.trim(),
      artist: manualArtist.trim(),
    });
    if (res.lyrics.length > 0) {
      setLyrics(res.lyrics);
      setIsSynced(res.isSynced);
      setShowManualSearch(false);
    } else {
      setLyrics([]);
    }
    setIsLoading(false);
  };

  const handleSaveCustomLyrics = () => {
    if (!currentTrack || !customLyricsDraft.trim()) return;
    const saved = saveCustomLyrics(currentTrack, customLyricsDraft);
    setLyrics(saved.lyrics);
    setIsSynced(saved.isSynced);
    setIsEditingLyrics(false);
  };

  return (
    <div className="fixed inset-0 top-14 md:top-16 bottom-20 md:bottom-24 z-30 bg-gradient-to-b from-[#18130a]/98 via-[#0e111a]/98 to-[#07090e]/99 backdrop-blur-3xl p-4 sm:p-8 flex flex-col items-center justify-between overflow-hidden">
      {/* Top Header */}
      <div className="w-full max-w-4xl flex items-center justify-between gap-3 pb-4 sm:pb-6 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden shadow-xl border border-white/10 shrink-0 bg-neutral-900">
            {currentTrack?.coverUrl && (
              <img
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-black text-white leading-tight truncate">
              {currentTrack?.title || 'Letras'}
            </h2>
            <p className="text-xs sm:text-sm text-amber-400/90 font-medium truncate">
              {currentTrack?.artist || 'Selecciona una canción'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currentTrack && (
            <button
              onClick={() => {
                setShowManualSearch((prev) => !prev);
                setIsEditingLyrics(false);
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-neutral-200 font-semibold transition-colors cursor-pointer"
              title="Buscar letra manualmente"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span>Buscar letra</span>
            </button>
          )}

          <div className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/20 text-xs text-amber-300 font-semibold font-mono">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isSynced ? 'KARAOKE SINCRONIZADO' : 'LETRA CLAICHY'}</span>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white transition-colors cursor-pointer"
            title="Cerrar letras"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Optional manual search bar */}
      {showManualSearch && currentTrack && (
        <form
          onSubmit={handleManualSearchSubmit}
          className="w-full max-w-2xl mt-4 p-3 rounded-2xl bg-slate-900/90 border border-amber-500/25 flex flex-col sm:flex-row gap-2 shrink-0"
        >
          <input
            type="text"
            value={manualTitle}
            onChange={(e) => setManualTitle(e.target.value)}
            placeholder="Nombre de la canción..."
            className="flex-1 h-9 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white outline-none focus:border-amber-400"
          />
          <input
            type="text"
            value={manualArtist}
            onChange={(e) => setManualArtist(e.target.value)}
            placeholder="Artista (opcional)..."
            className="flex-1 h-9 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
          >
            Buscar
          </button>
        </form>
      )}

      {/* Lyrics Content */}
      <div
        ref={containerRef}
        className="w-full max-w-3xl flex-1 overflow-y-auto py-8 sm:py-12 px-3 sm:px-4 space-y-5 sm:space-y-7 text-center scroll-smooth"
      >
        {isEditingLyrics && currentTrack ? (
          <div className="max-w-xl mx-auto space-y-3 text-left bg-slate-900/80 border border-white/10 rounded-2xl p-5">
            <label className="block text-xs font-bold text-amber-400 uppercase tracking-wider">
              Escribe o pega la letra de "{currentTrack.title}"
            </label>
            <textarea
              rows={10}
              value={customLyricsDraft}
              onChange={(e) => setCustomLyricsDraft(e.target.value)}
              placeholder="Pega aquí la letra línea por línea..."
              className="w-full p-3 rounded-xl bg-black/50 border border-white/10 text-sm text-white outline-none focus:border-amber-400 resize-y"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingLyrics(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveCustomLyrics}
                disabled={!customLyricsDraft.trim()}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Guardar letra</span>
              </button>
            </div>
          </div>
        ) : isLoading && lyrics.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-amber-300 gap-3">
            <Loader2 className="w-10 h-10 animate-spin" />
            <p className="text-base font-bold text-white">Buscando la letra de la canción...</p>
            <p className="text-xs text-neutral-400">Sincronizando estrofas para {currentTrack?.title}</p>
          </div>
        ) : lyrics.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-neutral-400 gap-4">
            <Mic2 className="w-12 h-12 opacity-30 text-amber-400" />
            <div className="space-y-1">
              <p className="text-lg font-bold text-white">
                No encontramos la letra automática para este título.
              </p>
              <p className="text-xs sm:text-sm opacity-75">
                Prueba buscarla por el nombre exacto o pega la letra tú mismo.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={() => setShowManualSearch(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Buscar con otro nombre</span>
              </button>
              <button
                onClick={() => {
                  setCustomLyricsDraft('');
                  setIsEditingLyrics(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition-all cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                <span>Pegar letra</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {isLoading && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 mb-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Cargando letra completa...</span>
              </div>
            )}
            {lyrics.map((line: TimedLyric, index: number) => {
              const isActive = index === activeIndex;
              const isPast = index < activeIndex;

              return (
                <div
                  key={index}
                  ref={isActive ? activeLineRef : null}
                  onClick={() => onSeek(line.time)}
                  className={`cursor-pointer transition-all duration-300 text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight select-none py-1 rounded-xl hover:text-white leading-snug ${
                    isActive
                      ? 'text-amber-300 scale-105 drop-shadow-[0_0_25px_rgba(245,158,11,0.5)] opacity-100'
                      : isPast
                      ? 'text-white/45 hover:text-white/75'
                      : 'text-white/25 hover:text-white/60'
                  }`}
                >
                  {line.text}
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Bottom Hint & Quick Actions */}
      <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400 pt-2 border-t border-white/[0.06] shrink-0">
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <Disc3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Haz clic en cualquier frase para saltar en la canción</span>
        </div>
        {currentTrack && !isEditingLyrics && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowManualSearch((prev) => !prev)}
              className="sm:hidden text-[11px] text-amber-400 hover:underline font-semibold"
            >
              Buscar otra letra
            </button>
            <button
              onClick={() => {
                setCustomLyricsDraft(lyrics.map((l) => l.text).join('\n'));
                setIsEditingLyrics(true);
              }}
              className="flex items-center gap-1 text-[11px] text-neutral-300 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Editar letra</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

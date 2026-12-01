import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileAudio,
  CheckCircle2,
} from 'lucide-react';
import { Song } from '../types';
import { offlineStorage } from '../services/offlineStorage';

interface OfflineManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportLocalTracks: (newTracks: Song[]) => void;
}

export const OfflineManagerModal: React.FC<OfflineManagerModalProps> = ({
  isOpen,
  onClose,
  onImportLocalTracks,
}) => {
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setUploadStatus(`Procesando ${files.length} archivo(s)...`);

    const importedSongs: Song[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const blobId = `local-blob-${Date.now()}-${i}`;

      await offlineStorage.saveAudioBlob(blobId, file);

      const fileNameClean = file.name.replace(/\.[^/.]+$/, '');
      const parts = fileNameClean.split(' - ');
      const artist = parts.length > 1 ? parts[0].trim() : 'Archivo Local';
      const title = parts.length > 1 ? parts[1].trim() : fileNameClean;

      const newSong: Song = {
        id: `local-song-${Date.now()}-${i}`,
        title,
        artist,
        album: 'Archivos Locales',
        duration: 180,
        youtubeId: '',
        coverUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&auto=format&fit=crop&q=80',
        genre: 'Audio Local',
        isLocalAudio: true,
        audioBlobId: blobId,
        isDownloaded: true,
      };

      await offlineStorage.cacheTrack(newSong);
      importedSongs.push(newSong);
    }

    onImportLocalTracks(importedSongs);
    setIsProcessing(false);
    setUploadStatus(`¡${importedSongs.length} pista(s) agregada(s) a tus Archivos Locales!`);
    setTimeout(() => setUploadStatus(null), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0e121a]/95 w-full max-w-lg rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.85)] border border-amber-500/20 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/5 bg-gradient-to-r from-amber-500/10 via-transparent to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <FileAudio className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-wide">
                Subir Audio Local (MP3 / WAV)
              </h2>
              <p className="text-[10px] text-amber-400/80 font-mono uppercase tracking-wider">
                Archivos de tu dispositivo
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="p-5 rounded-xl bg-slate-900/60 border border-amber-500/15 space-y-3">
            <div className="flex items-center gap-2">
              <FileAudio className="w-4 h-4 text-amber-400" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Importar Pistas de Audio
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Selecciona archivos MP3, WAV, OGG o M4A desde tu teléfono o computadora para agregarlos a tu lista de Archivos Locales en Claichy.
            </p>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept="audio/*,.mp3,.wav,.ogg,.m4a"
              multiple
              className="hidden"
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl border border-dashed border-amber-500/40 hover:border-amber-400 hover:bg-amber-500/10 text-white text-xs font-bold transition-all disabled:opacity-50 group cursor-pointer"
            >
              <Upload className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
              <span>{isProcessing ? 'Cargando archivos...' : 'Seleccionar pistas de tu equipo'}</span>
            </button>

            {uploadStatus && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-amber-400" />
                <span>{uploadStatus}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950/60 border-t border-white/5 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-white transition-all cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};


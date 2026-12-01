import React, { useState, useEffect, useRef } from 'react';
import { X, FolderPlus, Camera, Link2, Loader2 } from 'lucide-react';
import { Playlist } from '../types';
import { compressPlaylistImage } from '../utils/imageUpload';

interface CreatePlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (playlistData: Partial<Playlist>) => void;
  editingPlaylist?: Playlist | null;
}

const PRESET_COVERS = [
  '/assets/images/playlist_top_global_1794094172053.jpg',
  '/assets/images/playlist_urban_latino_1794094173265.jpg',
  '/assets/images/playlist_lofi_chill_1794094174055.jpg',
  '/assets/images/playlist_rock_classics_1794094172992.jpg',
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=400&auto=format&fit=crop&q=80',
];

const PRESET_COLORS = [
  '#f59e0b', // Amber Claichy
  '#d97706', // Warm Ochre
  '#6366F1', // Indigo Neon
  '#10B981', // Emerald
  '#EC4899', // Crimson Rose
  '#8B5CF6', // Violet Space
];

export const CreatePlaylistModal: React.FC<CreatePlaylistModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  editingPlaylist,
}) => {
  const [title, setTitle] = useState(editingPlaylist?.title || '');
  const [description, setDescription] = useState(editingPlaylist?.description || '');
  const [coverUrl, setCoverUrl] = useState(
    editingPlaylist?.coverUrl || PRESET_COVERS[0]
  );
  const [color, setColor] = useState(editingPlaylist?.color || PRESET_COLORS[0]);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle(editingPlaylist?.title || '');
      setDescription(editingPlaylist?.description || '');
      setCoverUrl(editingPlaylist?.coverUrl || PRESET_COVERS[0]);
      setColor(editingPlaylist?.color || PRESET_COLORS[0]);
      setCustomUrlInput('');
      setShowUrlInput(false);
      setPhotoError(null);
      setIsUploadingPhoto(false);
    }
  }, [isOpen, editingPlaylist]);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    setIsUploadingPhoto(true);
    try {
      const compressed = await compressPlaylistImage(file);
      setCoverUrl(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'No se pudo cargar la foto.');
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleApplyUrl = () => {
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    setPhotoError(null);
    setCoverUrl(trimmed);
    setShowUrlInput(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onCreate({
      title: title.trim(),
      description: description.trim() || 'Lista curada en Claichy Audio Studio',
      coverUrl,
      color,
      isOfflineAvailable: false,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#0e121a]/95 w-full max-w-lg max-h-[92dvh] flex flex-col rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.85)] border border-amber-500/20 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/5 bg-gradient-to-r from-amber-500/10 via-transparent to-transparent shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <FolderPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-wide">
                {editingPlaylist ? 'Editar Colección' : 'Nueva Colección Claichy'}
              </h2>
              <p className="text-[10px] text-amber-400/70 font-mono uppercase tracking-wider">
                Personaliza nombre y foto de portada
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 items-center sm:items-start">
            {/* Selected Cover Preview + Upload Photo */}
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="relative group cursor-pointer"
                title="Toca para poner tu propia foto"
              >
                <img
                  src={coverUrl}
                  alt="Portada"
                  className="w-32 h-32 rounded-xl object-cover shadow-2xl border border-white/15 bg-slate-900"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white">
                  <Camera className="w-5 h-5 text-amber-400" />
                  <span className="text-[10px] font-bold">Cambiar foto</span>
                </div>
                {isUploadingPhoto && (
                  <div className="absolute inset-0 rounded-xl bg-black/75 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Camera className="w-3 h-3" />
                  <span>Subir foto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowUrlInput((prev) => !prev)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] transition-colors cursor-pointer"
                  title="Pegar enlace de foto"
                >
                  <Link2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Inputs */}
            <div className="flex-1 w-full space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-amber-400/90 uppercase tracking-wider mb-1">
                  Título de la lista *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Sesiones Nocturnas & Lofi"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-900/90 text-white text-sm border border-white/10 focus:border-amber-400/80 focus:ring-1 focus:ring-amber-400/50 outline-none transition-all placeholder-slate-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Nota o descripción
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe la atmósfera, artistas o estilo..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900/90 text-white text-xs border border-white/10 focus:border-amber-400/80 focus:ring-1 focus:ring-amber-400/50 outline-none transition-all resize-none placeholder-slate-500"
                />
              </div>
            </div>
          </div>

          {photoError && (
            <p className="text-xs text-rose-400 font-medium">{photoError}</p>
          )}

          {showUrlInput && (
            <div className="flex gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10">
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="https://... pega el enlace de tu imagen"
                className="flex-1 bg-transparent text-xs text-white outline-none placeholder-slate-500"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Usar foto
              </button>
            </div>
          )}

          {/* Cover Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2">
              O elige una portada de estudio
            </label>
            <div className="grid grid-cols-6 gap-2">
              {PRESET_COVERS.map((url, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setCoverUrl(url)}
                  className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    coverUrl === url
                      ? 'border-amber-400 scale-105 shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                      : 'border-white/5 opacity-60 hover:opacity-100 hover:border-white/20'
                  }`}
                >
                  <img
                    src={url}
                    alt={`Preset ${i}`}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Color Gradient Tone */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Aura cromática
            </label>
            <div className="flex gap-2.5">
              {PRESET_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                    color === c ? 'scale-125 ring-2 ring-white shadow-[0_0_12px_rgba(255,255,255,0.4)]' : 'hover:scale-110 opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!title.trim() || isUploadingPhoto}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 shadow-[0_4px_16px_rgba(245,158,11,0.35)] hover:scale-102 active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {editingPlaylist ? 'Guardar Cambios' : 'Crear Colección'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

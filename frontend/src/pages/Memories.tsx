import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Edit3,
  FolderPlus,
  Grid2x2,
  LayoutGrid,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ComparisonSlider } from '../components/ComparisonSlider/ComparisonSlider';
import {
  DriedBotanicalSVG,
  TapeStrip,
} from '../components/Decorations/VintageIllustrations';
import {
  createAlbum,
  deleteMemoryItem,
  fetchAlbums,
  fetchMemories,
  renameAlbum,
  resolveApiUrl,
  updateMemoryItem,
} from '../services/api';
import type { AlbumItem, MemoryItem } from '../types/revive';

export const Memories: React.FC = () => {
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'masonry'>('grid');
  const [loading, setLoading] = useState(true);

  // Dialog refs
  const newAlbumDialogRef = useRef<HTMLDialogElement>(null);
  const renameAlbumDialogRef = useRef<HTMLDialogElement>(null);
  const editMemoryDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const inspectDialogRef = useRef<HTMLDialogElement>(null);

  // Form states
  const [newAlbumName, setNewAlbumName] = useState('');
  const [newAlbumDesc, setNewAlbumDesc] = useState('');
  const [renamingAlbum, setRenamingAlbum] = useState<AlbumItem | null>(null);
  const [renameText, setRenameText] = useState('');

  const [editingMem, setEditingMem] = useState<MemoryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editOccasion, setEditOccasion] = useState('');
  const [editAlbumId, setEditAlbumId] = useState('');

  const [deletingMem, setDeletingMem] = useState<MemoryItem | null>(null);
  const [inspectMem, setInspectMem] = useState<MemoryItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [alb, mem] = await Promise.all([
        fetchAlbums(),
        fetchMemories(selectedAlbumId || undefined, searchQuery || undefined),
      ]);
      setAlbums(alb);
      setMemories(mem);
    } finally {
      setLoading(false);
    }
  }, [selectedAlbumId, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumName.trim()) return;
    await createAlbum(newAlbumName.trim(), newAlbumDesc.trim());
    setNewAlbumName('');
    setNewAlbumDesc('');
    newAlbumDialogRef.current?.close();
    loadData();
  };

  const handleRenameAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingAlbum || !renameText.trim()) return;
    await renameAlbum(renamingAlbum.id, renameText.trim());
    renameAlbumDialogRef.current?.close();
    loadData();
  };

  const openEditMemory = (m: MemoryItem) => {
    setEditingMem(m);
    setEditTitle(m.title);
    setEditCaption(m.caption);
    setEditDate(m.date_label);
    setEditOccasion(m.occasion);
    setEditAlbumId(m.album_id ?? '');
    editMemoryDialogRef.current?.showModal();
  };

  const handleUpdateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMem || !editTitle.trim()) return;
    await updateMemoryItem(editingMem.id, {
      title: editTitle.trim(),
      caption: editCaption.trim(),
      date_label: editDate.trim(),
      occasion: editOccasion.trim(),
      album_id: editAlbumId,
    });
    editMemoryDialogRef.current?.close();
    loadData();
  };

  const confirmDeleteMemory = async () => {
    if (!deletingMem) return;
    await deleteMemoryItem(deletingMem.id);
    setDeletingMem(null);
    deleteDialogRef.current?.close();
    loadData();
  };

  const selectedAlbum = albums.find((a) => a.id === selectedAlbumId) ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="relative flex flex-col gap-4 border-b border-[#B8A795]/55 pb-7 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
            Digital Photo Archive
          </p>
          <h1 className="mt-1 font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
            Your little collection of forever.
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[#32291A]/80">
            Organize preserved photographs into albums with stories, dates, and occasions—without ever modifying your archival image files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => newAlbumDialogRef.current?.showModal()}
            className="inline-flex items-center gap-2 rounded-full border border-[#8D7662] bg-[#F8F5EF] px-4 py-2.5 font-label text-xs font-semibold text-[#32291A] hover:bg-[#F1E9DC]"
          >
            <FolderPlus className="h-4 w-4 text-[#5E4732]" />
            New Album
          </button>
          <Link
            to="/digitize"
            className="inline-flex items-center gap-2 rounded-full bg-[#5E4732] px-5 py-2.5 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#32291A]"
          >
            <Upload className="h-4 w-4" />
            Preserve Another Photo
          </Link>
        </div>
      </div>

      {/* Album Pills + Search & Layout Controls */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedAlbumId('')}
            className={`rounded-full px-3.5 py-1.5 font-label text-xs font-medium transition-colors ${
              selectedAlbumId === ''
                ? 'bg-[#5E4732] text-[#F8F5EF]'
                : 'border border-[#B8A795]/70 bg-[#F8F5EF] text-[#32291A] hover:bg-[#EAE0CE]'
            }`}
          >
            All Memories
          </button>
          {albums.map((alb) => (
            <div key={alb.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setSelectedAlbumId(alb.id)}
                className={`rounded-full px-3.5 py-1.5 font-label text-xs font-medium transition-colors ${
                  selectedAlbumId === alb.id
                    ? 'bg-[#5E4732] text-[#F8F5EF]'
                    : 'border border-[#B8A795]/70 bg-[#F8F5EF] text-[#32291A] hover:bg-[#EAE0CE]'
                }`}
              >
                {alb.name}{' '}
                <span className="ml-1 opacity-75">({alb.photo_count})</span>
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <search>
            <form onSubmit={(e) => e.preventDefault()} className="relative">
              <label htmlFor="memory-search" className="visually-hidden">
                Search saved memories
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8D7662]" />
              <input
                id="memory-search"
                type="search"
                placeholder="Search title, date, occasion…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-60 rounded-full border border-[#B8A795] bg-[#F8F5EF] py-1.5 pr-3 pl-9 text-xs text-[#32291A] placeholder:text-[#8D7662]"
              />
            </form>
          </search>

          {selectedAlbum && (
            <button
              type="button"
              onClick={() => {
                setRenamingAlbum(selectedAlbum);
                setRenameText(selectedAlbum.name);
                renameAlbumDialogRef.current?.showModal();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#B8A795] bg-[#F8F5EF] px-3 py-1.5 font-label text-xs text-[#5E4732] hover:bg-[#EAE0CE]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Rename Album
            </button>
          )}

          <div
            role="group"
            aria-label="Gallery layout"
            className="inline-flex rounded-full border border-[#B8A795] bg-[#F8F5EF] p-0.5"
          >
            <button
              type="button"
              aria-label="Grid layout"
              onClick={() => setLayoutMode('grid')}
              className={`rounded-full p-1.5 ${
                layoutMode === 'grid' ? 'bg-[#5E4732] text-[#F8F5EF]' : 'text-[#5E4732]'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Masonry layout"
              onClick={() => setLayoutMode('masonry')}
              className={`rounded-full p-1.5 ${
                layoutMode === 'masonry' ? 'bg-[#5E4732] text-[#F8F5EF]' : 'text-[#5E4732]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Gallery Content */}
      <div className="mt-8">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 animate-pulse rounded-xl border border-[#B8A795]/40 bg-[#F8F5EF]/70"
              />
            ))}
          </div>
        ) : memories.length === 0 ? (
          <div className="relative mx-auto max-w-xl rounded-2xl border border-[#B8A795]/70 bg-[#F8F5EF] p-10 text-center">
            <DriedBotanicalSVG className="mx-auto h-24 w-20 opacity-75" />
            <h2 className="mt-2 font-editorial text-3xl font-semibold text-[#32291A]">
              {searchQuery || selectedAlbumId
                ? 'No matching memories in this view'
                : 'Your archive is waiting for its first photograph'}
            </h2>
            <p className="mt-2 text-sm text-[#8D7662]">
              {searchQuery || selectedAlbumId
                ? 'Try clearing your search filter or picking another album.'
                : 'Digitize a printed picture and save it from the Restoration Studio or Export page to build your family archive.'}
            </p>
            <Link
              to="/digitize"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#5E4732] px-6 py-3 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#32291A]"
            >
              <Sparkles className="h-4 w-4" />
              Digitize a Photograph
            </Link>
          </div>
        ) : (
          <div
            className={
              layoutMode === 'masonry'
                ? 'columns-1 gap-6 space-y-6 sm:columns-2 lg:columns-3'
                : 'grid gap-7 sm:grid-cols-2 lg:grid-cols-3'
            }
          >
            {memories.map((mem) => (
              <article
                key={mem.id}
                className={`polaroid-card group relative break-inside-avoid rounded-sm p-3.5 pb-5 ${
                  layoutMode === 'masonry' ? 'mb-6' : ''
                }`}
              >
                <TapeStrip className="mx-auto -mt-6 mb-2 rotate-1 opacity-85" />

                <button
                  type="button"
                  data-cursor="photo"
                  onClick={() => {
                    setInspectMem(mem);
                    inspectDialogRef.current?.showModal();
                  }}
                  aria-label={`Inspect ${mem.title} before and after comparison`}
                  className="block w-full overflow-hidden border border-[#B8A795]/40 bg-[#EAE0CE]"
                >
                  <img
                    src={resolveApiUrl(mem.processed_url)}
                    alt={mem.title}
                    loading="lazy"
                    className={`w-full transition-transform duration-500 group-hover:scale-[1.03] ${
                      layoutMode === 'grid' ? 'aspect-[4/3] object-cover' : 'h-auto object-contain'
                    }`}
                  />
                </button>

                <div className="mt-3">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-hand text-2xl leading-tight text-[#32291A]">{mem.title}</h2>
                    {mem.album_name && (
                      <span className="shrink-0 rounded-full border border-[#B8A795]/60 bg-[#F1E9DC] px-2.5 py-0.5 font-label text-[10px] font-semibold text-[#5E4732]">
                        {mem.album_name}
                      </span>
                    )}
                  </div>

                  {mem.caption && (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#32291A]/80">
                      {mem.caption}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-[#B8A795]/35 pt-2.5 text-[11px] text-[#8D7662]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {mem.date_label || mem.occasion || 'Archived print'}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditMemory(mem)}
                        aria-label={`Edit details for ${mem.title}`}
                        className="rounded-full p-1.5 text-[#5E4732] hover:bg-[#F1E9DC]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeletingMem(mem);
                          deleteDialogRef.current?.showModal();
                        }}
                        aria-label={`Delete ${mem.title}`}
                        className="rounded-full p-1.5 text-[#8D7662] hover:bg-[#F1E9DC] hover:text-[#5E4732]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Create Album Dialog */}
      <dialog ref={newAlbumDialogRef} aria-labelledby="new-album-title">
        <div className="p-6">
          <div className="flex items-center justify-between border-b border-[#B8A795]/40 pb-3">
            <h1 id="new-album-title" className="font-editorial text-2xl font-semibold">
              Create New Album
            </h1>
            <form method="dialog">
              <button type="submit" aria-label="Close" className="p-1 text-[#8D7662]">
                <X className="h-5 w-5" />
              </button>
            </form>
          </div>
          <form onSubmit={handleCreateAlbum} className="mt-4 space-y-3">
            <div>
              <label htmlFor="alb-name" className="block font-label text-xs font-semibold text-[#5E4732]">
                Album Name
              </label>
              <input
                id="alb-name"
                type="text"
                required
                placeholder="e.g. Grandparents’ Farmhouse"
                value={newAlbumName}
                onChange={(e) => setNewAlbumName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="alb-desc" className="block font-label text-xs font-semibold text-[#5E4732]">
                Description (Optional)
              </label>
              <input
                id="alb-desc"
                type="text"
                value={newAlbumDesc}
                onChange={(e) => setNewAlbumDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <form method="dialog">
                <button
                  type="submit"
                  className="rounded-full border border-[#B8A795] px-4 py-2 font-label text-xs font-medium"
                >
                  Cancel
                </button>
              </form>
              <button
                type="submit"
                className="rounded-full bg-[#5E4732] px-5 py-2 font-label text-xs font-semibold text-[#F8F5EF]"
              >
                Create Album
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Rename Album Dialog */}
      <dialog ref={renameAlbumDialogRef} aria-labelledby="rename-album-title">
        <div className="p-6">
          <h1 id="rename-album-title" className="font-editorial text-2xl font-semibold">
            Rename Album
          </h1>
          <form onSubmit={handleRenameAlbum} className="mt-4 space-y-4">
            <div>
              <label htmlFor="ren-alb" className="block font-label text-xs font-semibold text-[#5E4732]">
                Album Title
              </label>
              <input
                id="ren-alb"
                type="text"
                required
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <form method="dialog">
                <button
                  type="submit"
                  className="rounded-full border border-[#B8A795] px-4 py-2 font-label text-xs font-medium"
                >
                  Cancel
                </button>
              </form>
              <button
                type="submit"
                className="rounded-full bg-[#5E4732] px-5 py-2 font-label text-xs font-semibold text-[#F8F5EF]"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Edit Memory Metadata Dialog */}
      <dialog ref={editMemoryDialogRef} aria-labelledby="edit-mem-title">
        <div className="p-6">
          <div className="flex items-center justify-between border-b border-[#B8A795]/40 pb-3">
            <h1 id="edit-mem-title" className="font-editorial text-2xl font-semibold">
              Edit Memory Notes
            </h1>
            <form method="dialog">
              <button type="submit" aria-label="Close" className="p-1 text-[#8D7662]">
                <X className="h-5 w-5" />
              </button>
            </form>
          </div>
          <form onSubmit={handleUpdateMemory} className="mt-4 space-y-3">
            <div>
              <label htmlFor="ed-title" className="block font-label text-xs font-semibold text-[#5E4732]">
                Title
              </label>
              <input
                id="ed-title"
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ed-date" className="block font-label text-xs font-semibold text-[#5E4732]">
                  Date
                </label>
                <input
                  id="ed-date"
                  type="text"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ed-occ" className="block font-label text-xs font-semibold text-[#5E4732]">
                  Occasion
                </label>
                <input
                  id="ed-occ"
                  type="text"
                  value={editOccasion}
                  onChange={(e) => setEditOccasion(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ed-alb" className="block font-label text-xs font-semibold text-[#5E4732]">
                Album
              </label>
              <select
                id="ed-alb"
                value={editAlbumId}
                onChange={(e) => setEditAlbumId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
              >
                <option value="">Unfiled</option>
                {albums.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ed-cap" className="block font-label text-xs font-semibold text-[#5E4732]">
                Caption
              </label>
              <textarea
                id="ed-cap"
                rows={2}
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <form method="dialog">
                <button
                  type="submit"
                  className="rounded-full border border-[#B8A795] px-4 py-2 font-label text-xs font-medium"
                >
                  Cancel
                </button>
              </form>
              <button
                type="submit"
                className="rounded-full bg-[#5E4732] px-5 py-2 font-label text-xs font-semibold text-[#F8F5EF]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Delete Confirmation Modal (Safe action autofocused per guidelines) */}
      <dialog ref={deleteDialogRef} aria-labelledby="delete-mem-title">
        <div className="p-6">
          <h1 id="delete-mem-title" className="font-editorial text-2xl font-semibold text-[#32291A]">
            Remove this memory from archive?
          </h1>
          <p className="mt-2 text-sm text-[#8D7662]">
            &ldquo;{deletingMem?.title}&rdquo; will be removed from My Memories. Make sure you have downloaded any copy you want to keep.
          </p>
          <div className="mt-6 flex justify-end gap-2.5">
            <form method="dialog">
              <button
                type="submit"
                autoFocus
                className="rounded-full border border-[#8D7662] bg-[#F1E9DC] px-4 py-2 font-label text-xs font-semibold text-[#32291A]"
              >
                Keep Memory
              </button>
            </form>
            <button
              type="button"
              onClick={confirmDeleteMemory}
              className="rounded-full bg-[#5E4732] px-5 py-2 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#32291A]"
            >
              Remove
            </button>
          </div>
        </div>
      </dialog>

      {/* Inspect Memory Before/After Dialog */}
      <dialog
        ref={inspectDialogRef}
        aria-labelledby="inspect-mem-title"
        className="w-[min(94vw,760px)] max-w-none!"
      >
        {inspectMem && (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[#B8A795]/40 pb-3">
              <div>
                <h1 id="inspect-mem-title" className="font-editorial text-2xl font-semibold">
                  {inspectMem.title}
                </h1>
                <p className="text-xs text-[#8D7662]">
                  {inspectMem.date_label} {inspectMem.occasion ? `• ${inspectMem.occasion}` : ''}
                </p>
              </div>
              <form method="dialog">
                <button type="submit" aria-label="Close" className="p-1 text-[#8D7662]">
                  <X className="h-5 w-5" />
                </button>
              </form>
            </div>
            <ComparisonSlider
              originalSrc={resolveApiUrl(inspectMem.original_url)}
              processedSrc={resolveApiUrl(inspectMem.processed_url)}
              originalLabel="Original Capture"
              processedLabel="Preserved Print"
              allowFullscreen={false}
            />
          </div>
        )}
      </dialog>
    </div>
  );
};

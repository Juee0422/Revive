import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Columns2,
  Download,
  FolderHeart,
  Image as ImageIcon,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchAlbums,
  fetchExportMetadata,
  resolveApiUrl,
  saveMemoryToArchive,
} from '../../services/api';
import type { AlbumItem, PreservationReport } from '../../types/revive';
import { ComparisonSlider } from '../ComparisonSlider/ComparisonSlider';
import { TapeStrip } from '../Decorations/VintageIllustrations';

interface ExportPanelProps {
  photoId: string;
  filename: string;
  processedUrl: string;
  baselineUrl: string;
  originalUrl: string;
  originalDimensions: [number, number];
  processedDimensions: [number, number];
  preservationReport?: PreservationReport | null;
  onSavedToMemories?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  photoId,
  filename,
  processedUrl,
  baselineUrl,
  originalUrl,
  originalDimensions,
  processedDimensions,
  preservationReport,
  onSavedToMemories,
}) => {
  const [format, setFormat] = useState<'jpeg' | 'png'>('jpeg');
  const [quality, setQuality] = useState<number>(95);
  const [showCompare, setShowCompare] = useState(false);
  const [exportStats, setExportStats] = useState<{
    width: number;
    height: number;
    sizeBytes: number;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Archive save state
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [saveTitle, setSaveTitle] = useState(
    filename.replace(/\.[^.]+$/, '') || 'Preserved Memory',
  );
  const [saveCaption, setSaveCaption] = useState('');
  const [saveDate, setSaveDate] = useState('');
  const [saveOccasion, setSaveOccasion] = useState('');
  const [saveAlbumId, setSaveAlbumId] = useState<string>('');
  const [savingArchive, setSavingArchive] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    fetchAlbums()
      .then((list) => {
        setAlbums(list);
        if (list.length > 0 && !saveAlbumId) {
          setSaveAlbumId(list[0].id);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchExportMetadata(photoId, format, quality, 'processed')
      .then((info) => {
        if (!cancelled) {
          setExportStats({
            width: info.width,
            height: info.height,
            sizeBytes: info.sizeBytes,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [photoId, format, quality]);

  const triggerDownload = async (variant: 'processed' | 'original') => {
    setDownloading(true);
    try {
      const info = await fetchExportMetadata(photoId, format, quality, variant);
      const url = URL.createObjectURL(info.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = info.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveTitle.trim()) return;
    setSavingArchive(true);
    try {
      await saveMemoryToArchive({
        photo_id: photoId,
        title: saveTitle.trim(),
        caption: saveCaption.trim(),
        date_label: saveDate.trim(),
        occasion: saveOccasion.trim(),
        album_id: saveAlbumId || null,
      });
      setSavedSuccess(true);
      onSavedToMemories?.();
    } finally {
      setSavingArchive(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left: Polaroid Presentation or Comparison */}
      <div className="lg:col-span-7">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-label text-xs font-semibold tracking-wider text-[#8D7662] uppercase">
            {showCompare ? 'Aligned Before & After' : 'Final Archival Print Preview'}
          </span>
          <button
            type="button"
            onClick={() => setShowCompare((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#B8A795] bg-[#F8F5EF] px-3.5 py-1.5 font-label text-xs font-medium text-[#5E4732] hover:bg-[#F1E9DC]"
          >
            <Columns2 className="h-3.5 w-3.5" />
            {showCompare ? 'Show Polaroid Frame' : 'Compare Before & After'}
          </button>
        </div>

        {showCompare ? (
          <ComparisonSlider
            originalSrc={resolveApiUrl(baselineUrl)}
            processedSrc={resolveApiUrl(processedUrl)}
            originalLabel="Original Crop"
            processedLabel="Digitized"
          />
        ) : (
          <div className="relative mx-auto max-w-xl">
            <TapeStrip className="mx-auto -mb-2.5 rotate-[-2deg]" />
            <figure className="polaroid-card rounded-sm p-4 pb-8 sm:p-6 sm:pb-10">
              <div className="overflow-hidden border border-[#B8A795]/40 bg-[#EAE0CE]">
                <img
                  src={resolveApiUrl(processedUrl)}
                  alt="Final preserved photograph"
                  className="max-h-[60vh] w-full object-contain"
                />
              </div>
              <figcaption className="mt-4 flex items-center justify-between gap-4">
                <span className="font-hand text-2xl text-[#32291A]">
                  {saveTitle || 'Preserved Memory'}
                </span>
                <span className="font-label text-xs text-[#8D7662]">
                  {processedDimensions[0]} &times; {processedDimensions[1]} px
                </span>
              </figcaption>
            </figure>
          </div>
        )}

        {/* Preservation Report Summary */}
        {preservationReport && (
          <div className="mt-6 rounded-2xl border border-[#B8A795]/70 bg-[#F8F5EF] p-5">
            <h3 className="flex items-center gap-2 font-label text-xs font-bold tracking-wider text-[#5E4732] uppercase">
              <ShieldCheck className="h-4 w-4" />
              Verified Preservation Report
            </h3>
            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-[#F1E9DC]/70 px-3 py-2">
                <dt className="text-[#8D7662]">Boundaries &amp; Perspective</dt>
                <dd className="font-semibold text-[#32291A]">
                  {preservationReport.boundaries_status} • {preservationReport.perspective_status}
                </dd>
              </div>
              <div className="rounded-lg bg-[#F1E9DC]/70 px-3 py-2">
                <dt className="text-[#8D7662]">Glare Analysis</dt>
                <dd className="font-semibold text-[#32291A]">{preservationReport.glare_status}</dd>
              </div>
              <div className="rounded-lg bg-[#F1E9DC]/70 px-3 py-2">
                <dt className="text-[#8D7662]">Original Colour Appearance</dt>
                <dd className="font-semibold text-[#32291A]">{preservationReport.color_appearance}</dd>
              </div>
              <div className="rounded-lg bg-[#F1E9DC]/70 px-3 py-2">
                <dt className="text-[#8D7662]">Facial Modifications</dt>
                <dd className="font-semibold text-[#32291A]">{preservationReport.facial_modifications}</dd>
              </div>
              <div className="rounded-lg bg-[#F1E9DC]/70 px-3 py-2">
                <dt className="text-[#8D7662]">Generative Reconstruction</dt>
                <dd className="font-semibold text-[#32291A]">{preservationReport.generative_reconstruction}</dd>
              </div>
              <div className="rounded-lg bg-[#F1E9DC]/70 px-3 py-2">
                <dt className="text-[#8D7662]">Original Source</dt>
                <dd className="font-semibold text-[#32291A]">{preservationReport.original_source_status}</dd>
              </div>
            </dl>
            {preservationReport.upscaling_note && (
              <p className="mt-2.5 text-xs text-[#5E4732]">{preservationReport.upscaling_note}</p>
            )}
          </div>
        )}
      </div>

      {/* Right: Format, File Specs, Downloads, Save to Memories */}
      <div className="space-y-6 lg:col-span-5">
        {/* Export Controls Card */}
        <div className="rounded-2xl border border-[#B8A795]/75 bg-[#F8F5EF] p-6 shadow-xs">
          <h2 className="font-editorial text-2xl font-semibold text-[#32291A]">
            Export Options
          </h2>
          <p className="mt-1 text-xs text-[#8D7662]">
            Original aspect ratio &amp; ICC colour profile preserved at maximum available processed resolution.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <span className="block font-label text-xs font-semibold text-[#5E4732] uppercase">
                File Format
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(['jpeg', 'png'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      format === fmt
                        ? 'border-[#5E4732] bg-[#5E4732] text-[#F8F5EF]'
                        : 'border-[#B8A795] bg-[#F1E9DC]/60 text-[#32291A] hover:bg-[#F1E9DC]'
                    }`}
                  >
                    <span className="block font-label text-xs font-bold uppercase">{fmt}</span>
                    <span className="block text-[11px] opacity-85">
                      {fmt === 'jpeg' ? 'Compact archival print' : 'Lossless archival master'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {format === 'jpeg' && (
              <div>
                <div className="flex justify-between font-label text-xs">
                  <label htmlFor="export-quality" className="font-semibold text-[#5E4732]">
                    JPEG Quality
                  </label>
                  <span className="text-[#32291A]">{quality}%</span>
                </div>
                <input
                  id="export-quality"
                  type="range"
                  min={75}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="revive-slider mt-2"
                />
              </div>
            )}

            {/* Honest Specifications */}
            <div className="rounded-xl border border-[#B8A795]/50 bg-[#F1E9DC]/70 p-3.5 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-[#8D7662]">Original Dimensions</span>
                <span className="font-medium text-[#32291A]">
                  {originalDimensions[0]} &times; {originalDimensions[1]} px
                </span>
              </div>
              <div className="flex justify-between border-t border-[#B8A795]/35 py-1">
                <span className="text-[#8D7662]">Final Output Dimensions</span>
                <span className="font-semibold text-[#32291A]">
                  {exportStats?.width ?? processedDimensions[0]} &times;{' '}
                  {exportStats?.height ?? processedDimensions[1]} px
                </span>
              </div>
              <div className="flex justify-between border-t border-[#B8A795]/35 py-1">
                <span className="text-[#8D7662]">Estimated File Size</span>
                <span className="font-medium text-[#32291A]">
                  {exportStats ? formatBytes(exportStats.sizeBytes) : 'Calculating…'}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#B8A795]/35 py-1">
                <span className="text-[#8D7662]">Format</span>
                <span className="font-medium uppercase text-[#32291A]">{format}</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={downloading}
                onClick={() => triggerDownload('processed')}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#5E4732] px-5 py-3 font-label text-sm font-semibold text-[#F8F5EF] shadow-xs transition-colors hover:bg-[#32291A] disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {downloading ? 'Preparing File…' : `Download Digitized ${format.toUpperCase()}`}
              </button>

              <button
                type="button"
                disabled={downloading}
                onClick={() => triggerDownload('original')}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#8D7662] bg-[#F1E9DC] px-5 py-2.5 font-label text-xs font-semibold text-[#32291A] hover:bg-[#C9B79F]/40"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Download Untouched Original Scan
              </button>
            </div>
          </div>
        </div>

        {/* Save to My Memories Archive */}
        <form
          onSubmit={handleSaveMemory}
          className="rounded-2xl border border-[#B8A795]/75 bg-[#F8F5EF] p-6 shadow-xs"
        >
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#32291A]">
            <FolderHeart className="h-5 w-5 text-[#5E4732]" />
            Save to My Memories
          </h2>
          <p className="mt-1 text-xs text-[#8D7662]">
            Catalog this photograph in an album with dates and notes without altering the image file.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="mem-title" className="block font-label text-xs font-semibold text-[#5E4732]">
                Memory Title
              </label>
              <input
                id="mem-title"
                type="text"
                required
                value={saveTitle}
                onChange={(e) => setSaveTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm text-[#32291A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mem-date" className="block font-label text-xs font-semibold text-[#5E4732]">
                  Date / Year
                </label>
                <input
                  id="mem-date"
                  type="text"
                  placeholder="e.g. Summer 1994"
                  value={saveDate}
                  onChange={(e) => setSaveDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm text-[#32291A]"
                />
              </div>
              <div>
                <label htmlFor="mem-occasion" className="block font-label text-xs font-semibold text-[#5E4732]">
                  Occasion
                </label>
                <input
                  id="mem-occasion"
                  type="text"
                  placeholder="e.g. Birthday"
                  value={saveOccasion}
                  onChange={(e) => setSaveOccasion(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm text-[#32291A]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="mem-album" className="block font-label text-xs font-semibold text-[#5E4732]">
                Album
              </label>
              <select
                id="mem-album"
                value={saveAlbumId}
                onChange={(e) => setSaveAlbumId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm text-[#32291A]"
              >
                <option value="">Unfiled Memories</option>
                {albums.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mem-caption" className="block font-label text-xs font-semibold text-[#5E4732]">
                Story or Caption
              </label>
              <textarea
                id="mem-caption"
                rows={2}
                placeholder="Write a note about who is in this photograph…"
                value={saveCaption}
                onChange={(e) => setSaveCaption(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/50 px-3 py-2 text-sm text-[#32291A]"
              />
            </div>

            {savedSuccess ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#5E4732]/35 bg-[#F1E9DC] px-4 py-3 text-xs font-medium text-[#5E4732]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Saved to your My Memories archive.
              </div>
            ) : (
              <button
                type="submit"
                disabled={savingArchive}
                className="w-full rounded-full border border-[#5E4732] bg-[#F1E9DC] px-5 py-2.5 font-label text-sm font-semibold text-[#5E4732] transition-colors hover:bg-[#5E4732] hover:text-[#F8F5EF] disabled:opacity-50"
              >
                {savingArchive ? 'Archiving…' : 'Archive in My Memories'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

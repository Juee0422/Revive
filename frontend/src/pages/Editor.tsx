import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Aperture,
  CheckCircle2,
  Crop,
  Download,
  Eye,
  FolderHeart,
  History,
  Info,
  Layers,
  Loader2,
  Maximize,
  Palette,
  Redo2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Undo2,
  Upload,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ComparisonSlider,
  type ComparisonViewMode,
} from '../components/ComparisonSlider/ComparisonSlider';
import { CornerCropOverlay } from '../components/PhotoDetector/CornerCropOverlay';
import { useStudio } from '../context/StudioContext';
import {
  detectBoundaries,
  fetchAlbums,
  processPhotograph,
  resolveApiUrl,
  saveMemoryToArchive,
  uploadPhotographWithProgress,
} from '../services/api';
import type {
  AlbumItem,
  CornerPoint,
  EnhancementMode,
  ProcessingSettings,
  ProcessPhotoResponse,
} from '../types/revive';

type StudioTool =
  | 'original'
  | 'crop'
  | 'perspective'
  | 'glare'
  | 'clarity'
  | 'noise'
  | 'color'
  | 'info';

const LEFT_TOOLS: { id: StudioTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'original', label: 'Original', icon: Eye },
  { id: 'crop', label: 'Crop', icon: Crop },
  { id: 'perspective', label: 'Perspective', icon: Layers },
  { id: 'glare', label: 'Glare Reduction', icon: SunMedium },
  { id: 'clarity', label: 'Clarity', icon: Sparkles },
  { id: 'noise', label: 'Noise Reduction', icon: Waves },
  { id: 'color', label: 'Colour Lock', icon: Palette },
  { id: 'info', label: 'Image Info', icon: Info },
];

export const Editor: React.FC = () => {
  const navigate = useNavigate();
  const {
    sessions,
    activeSession,
    addUploadedPhotos,
    setActivePhotoId,
    updateSessionResult,
  } = useStudio();

  const [activeTool, setActiveTool] = useState<StudioTool>('clarity');
  const [viewMode, setViewMode] = useState<ComparisonViewMode>('split');
  const [zoom, setZoom] = useState(1);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const [draftSettings, setDraftSettings] = useState<ProcessingSettings | null>(null);
  const [historyStack, setHistoryStack] = useState<ProcessingSettings[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const [processing, setProcessing] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<ProcessPhotoResponse | null>(null);
  const [imgBust, setImgBust] = useState<number>(Date.now());

  // Save to Memories dialog
  const saveDialogRef = useRef<HTMLDialogElement>(null);
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [memTitle, setMemTitle] = useState('');
  const [memDate, setMemDate] = useState('');
  const [memAlbum, setMemAlbum] = useState('');
  const [memSaved, setMemSaved] = useState(false);

  // Initialize draft settings whenever activeSession switches
  useEffect(() => {
    if (!activeSession) return;
    const initial = activeSession.settings;
    setDraftSettings(initial);
    setHistoryStack([initial]);
    setHistoryIndex(0);
    setLatestResult(activeSession.latestProcess);
    setMemTitle(activeSession.upload.filename.replace(/\.[^.]+$/, '') || 'Preserved Memory');
    setMemSaved(false);
  }, [activeSession?.upload.photo_id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchAlbums()
      .then((list) => {
        setAlbums(list);
        if (list[0]) setMemAlbum(list[0].id);
      })
      .catch(() => {});
  }, []);

  const executeProcess = useCallback(
    async (photoId: string, settingsToRun: ProcessingSettings, pushHistory: boolean) => {
      setProcessing(true);
      setProcessError(null);
      try {
        const res = await processPhotograph(photoId, settingsToRun);
        setLatestResult(res);
        setImgBust(Date.now());
        updateSessionResult(photoId, settingsToRun, res);
        if (pushHistory) {
          setHistoryStack((prev) => {
            const sliced = prev.slice(0, historyIndex + 1);
            return [...sliced, settingsToRun];
          });
          setHistoryIndex((idx) => idx + 1);
        }
      } catch (err) {
        setProcessError(err instanceof Error ? err.message : 'Processing failed.');
      } finally {
        setProcessing(false);
      }
    },
    [historyIndex, updateSessionResult],
  );

  // Trigger initial process automatically if we enter studio without latestProcess
  useEffect(() => {
    if (activeSession && !activeSession.latestProcess && draftSettings && !processing) {
      executeProcess(activeSession.upload.photo_id, draftSettings, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession?.upload.photo_id]);

  const commitSettingsChange = (next: ProcessingSettings) => {
    setDraftSettings(next);
    if (activeSession) {
      executeProcess(activeSession.upload.photo_id, next, true);
    }
  };

  const applyModePreset = (mode: EnhancementMode) => {
    if (!draftSettings) return;
    let next: ProcessingSettings;
    if (mode === 'faithful') {
      next = {
        ...draftSettings,
        mode: 'faithful',
        clarity: 10,
        denoising: 0,
        sharpening: 0,
        glare_reduction: activeSession?.upload.analysis.glare_severity === 'none' ? 0 : 40,
        illumination_correction: 15,
        color_preservation: true,
        upscale_2x: false,
      };
    } else if (mode === 'gentle') {
      next = {
        ...draftSettings,
        mode: 'gentle',
        clarity: 28,
        denoising: 20,
        sharpening: 18,
        glare_reduction: activeSession?.upload.analysis.glare_severity === 'none' ? 0 : 50,
        illumination_correction: 30,
        color_preservation: true,
        upscale_2x: false,
      };
    } else {
      next = {
        ...draftSettings,
        mode: 'advanced',
        clarity: 38,
        denoising: 28,
        sharpening: 26,
        glare_reduction: activeSession?.upload.analysis.glare_severity === 'none' ? 0 : 60,
        illumination_correction: 35,
        color_preservation: true,
      };
    }
    commitSettingsChange(next);
  };

  const handleUndo = () => {
    if (historyIndex <= 0 || !activeSession) return;
    const targetIdx = historyIndex - 1;
    const prevSettings = historyStack[targetIdx];
    setHistoryIndex(targetIdx);
    setDraftSettings(prevSettings);
    executeProcess(activeSession.upload.photo_id, prevSettings, false);
  };

  const handleRedo = () => {
    if (historyIndex >= historyStack.length - 1 || !activeSession) return;
    const targetIdx = historyIndex + 1;
    const nextSettings = historyStack[targetIdx];
    setHistoryIndex(targetIdx);
    setDraftSettings(nextSettings);
    executeProcess(activeSession.upload.photo_id, nextSettings, false);
  };

  const handleReset = () => {
    if (!activeSession) return;
    const defaults = activeSession.upload.default_settings;
    commitSettingsChange(defaults);
  };

  const handleLoadSampleIntoStudio = async () => {
    setProcessing(true);
    try {
      const r = await fetch('/samples/sample-table-scan.jpg');
      const blob = await r.blob();
      const file = new File([blob], 'sample_table_scan.jpg', { type: 'image/jpeg' });
      const up = await uploadPhotographWithProgress(file, file.name);
      addUploadedPhotos([up]);
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveQuickMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !memTitle.trim()) return;
    await saveMemoryToArchive({
      photo_id: activeSession.upload.photo_id,
      title: memTitle.trim(),
      date_label: memDate.trim(),
      album_id: memAlbum || null,
    });
    setMemSaved(true);
  };

  // Empty State when opened directly without uploading first
  if (!activeSession || !draftSettings) {
    return (
      <div className="flex min-h-screen flex-col bg-[#1D1712] text-[#F8F5EF]">
        <header className="flex h-14 items-center justify-between border-b border-[#3B3025] bg-[#251E17] px-4">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold text-[#F8F5EF]">
            <Aperture className="h-5 w-5 text-[#C9B79F]" />
            REVIVE Studio
          </Link>
          <Link to="/digitize" className="font-label text-xs text-[#C9B79F] hover:text-[#F8F5EF]">
            Back to Workspace
          </Link>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-[#3B3025] bg-[#251E17] p-8">
            <SlidersHorizontal className="mx-auto h-10 w-10 text-[#C9B79F]" />
            <h1 className="mt-4 font-editorial text-3xl font-semibold">
              Restoration Studio is Ready
            </h1>
            <p className="mt-2 text-sm text-[#C9B79F]">
              Upload or scan a printed photograph first, or load our archival oak-desk sample to test boundary detection and clarity controls.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/digitize"
                className="inline-flex items-center gap-2 rounded-full bg-[#8D7662] px-5 py-2.5 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#5E4732]"
              >
                <Upload className="h-4 w-4" />
                Upload or Scan
              </Link>
              <button
                type="button"
                disabled={processing}
                onClick={handleLoadSampleIntoStudio}
                className="inline-flex items-center gap-2 rounded-full border border-[#8D7662] px-5 py-2.5 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#3B3025]"
              >
                {processing ? 'Loading Sample…' : 'Load Sample Scan'}
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const analysis = activeSession.upload.analysis;
  const processedSrc = `${resolveApiUrl(
    latestResult?.processed_url ?? activeSession.upload.preview_url,
  )}?v=${imgBust}`;
  const baselineSrc = `${resolveApiUrl(
    latestResult?.baseline_url ?? activeSession.upload.preview_url,
  )}?v=${imgBust}`;
  const originalSrc = resolveApiUrl(activeSession.upload.original_url);

  const cornersForCrop: [CornerPoint, CornerPoint, CornerPoint, CornerPoint] =
    draftSettings.corners ?? analysis.boundary_detection.corners;

  const controlsPanelContent = (
    <div className="space-y-5 text-xs">
      {/* Enhancement Mode Selector */}
      <div>
        <span className="block font-label text-[11px] font-bold tracking-wider text-[#C9B79F] uppercase">
          Restoration Mode
        </span>
        <div className="mt-2 grid gap-2">
          {(
            [
              {
                id: 'faithful',
                name: 'Faithful Digitization',
                badge: 'Default',
                desc: 'Isolate print, fix perspective & mild glare. Keeps grain & softness untouched.',
              },
              {
                id: 'gentle',
                name: 'Gentle Clarity',
                badge: 'Balanced',
                desc: 'Adds edge-aware denoising & conservative clarity with face protection.',
              },
              {
                id: 'advanced',
                name: 'Advanced Quality',
                badge: 'Full Control',
                desc: 'Manual slider range + optional 2x Lanczos resampling.',
              },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => applyModePreset(m.id)}
              className={`rounded-xl border p-3 text-left transition-colors ${
                draftSettings.mode === m.id
                  ? 'border-[#C9B79F] bg-[#5E4732] text-[#F8F5EF]'
                  : 'border-[#3B3025] bg-[#1D1712] text-[#C9B79F] hover:border-[#8D7662]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-[#F8F5EF]">{m.name}</span>
                <span className="rounded-full bg-[#251E17]/80 px-2 py-0.5 text-[10px] text-[#C9B79F]">
                  {m.badge}
                </span>
              </div>
              <p className="mt-1 text-[11px] opacity-85">{m.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Real Processing Sliders */}
      <div className="space-y-4 rounded-xl border border-[#3B3025] bg-[#1D1712] p-4">
        <span className="block font-label text-[11px] font-bold tracking-wider text-[#C9B79F] uppercase">
          Processing Controls
        </span>

        {/* Clarity */}
        <div>
          <div className="flex justify-between">
            <label htmlFor="sl-clarity" className="text-[#F8F5EF]">
              Clarity (Luminance Micro-Contrast)
            </label>
            <span className="font-label text-[#C9B79F]">{draftSettings.clarity}%</span>
          </div>
          <input
            id="sl-clarity"
            type="range"
            min={0}
            max={100}
            value={draftSettings.clarity}
            onChange={(e) =>
              setDraftSettings({ ...draftSettings, clarity: Number(e.target.value) })
            }
            onMouseUp={() => commitSettingsChange(draftSettings)}
            onTouchEnd={() => commitSettingsChange(draftSettings)}
            className="revive-slider mt-1.5"
          />
        </div>

        {/* Denoising */}
        <div>
          <div className="flex justify-between">
            <label htmlFor="sl-denoise" className="text-[#F8F5EF]">
              Noise Reduction (Face-Protected)
            </label>
            <span className="font-label text-[#C9B79F]">{draftSettings.denoising}%</span>
          </div>
          <input
            id="sl-denoise"
            type="range"
            min={0}
            max={100}
            value={draftSettings.denoising}
            onChange={(e) =>
              setDraftSettings({ ...draftSettings, denoising: Number(e.target.value) })
            }
            onMouseUp={() => commitSettingsChange(draftSettings)}
            onTouchEnd={() => commitSettingsChange(draftSettings)}
            className="revive-slider mt-1.5"
          />
          {draftSettings.mode === 'faithful' && (
            <p className="mt-1 text-[10px] text-[#8D7662]">
              Switch to Gentle or Advanced mode to engage denoising above 0%.
            </p>
          )}
        </div>

        {/* Sharpening */}
        <div>
          <div className="flex justify-between">
            <label htmlFor="sl-sharpen" className="text-[#F8F5EF]">
              Conservative Sharpening
            </label>
            <span className="font-label text-[#C9B79F]">{draftSettings.sharpening}%</span>
          </div>
          <input
            id="sl-sharpen"
            type="range"
            min={0}
            max={100}
            value={draftSettings.sharpening}
            onChange={(e) =>
              setDraftSettings({ ...draftSettings, sharpening: Number(e.target.value) })
            }
            onMouseUp={() => commitSettingsChange(draftSettings)}
            onTouchEnd={() => commitSettingsChange(draftSettings)}
            className="revive-slider mt-1.5"
          />
        </div>

        {/* Glare Reduction */}
        <div>
          <div className="flex justify-between">
            <label htmlFor="sl-glare" className="text-[#F8F5EF]">
              Glare Attenuation
            </label>
            <span className="font-label text-[#C9B79F]">{draftSettings.glare_reduction}%</span>
          </div>
          <input
            id="sl-glare"
            type="range"
            min={0}
            max={100}
            value={draftSettings.glare_reduction}
            onChange={(e) =>
              setDraftSettings({ ...draftSettings, glare_reduction: Number(e.target.value) })
            }
            onMouseUp={() => commitSettingsChange(draftSettings)}
            onTouchEnd={() => commitSettingsChange(draftSettings)}
            className="revive-slider mt-1.5"
          />
        </div>

        {/* Illumination Leveling */}
        <div>
          <div className="flex justify-between">
            <label htmlFor="sl-illum" className="text-[#F8F5EF]">
              Uneven Lighting Balance
            </label>
            <span className="font-label text-[#C9B79F]">
              {draftSettings.illumination_correction}%
            </span>
          </div>
          <input
            id="sl-illum"
            type="range"
            min={0}
            max={100}
            value={draftSettings.illumination_correction}
            onChange={(e) =>
              setDraftSettings({
                ...draftSettings,
                illumination_correction: Number(e.target.value),
              })
            }
            onMouseUp={() => commitSettingsChange(draftSettings)}
            onTouchEnd={() => commitSettingsChange(draftSettings)}
            className="revive-slider mt-1.5"
          />
        </div>

        {/* Toggles */}
        <div className="space-y-2.5 border-t border-[#3B3025] pt-3">
          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="text-[#F8F5EF]">Perspective Correction</span>
            <input
              type="checkbox"
              checked={draftSettings.apply_perspective_correction}
              onChange={(e) =>
                commitSettingsChange({
                  ...draftSettings,
                  apply_perspective_correction: e.target.checked,
                })
              }
              className="accent-[#C9B79F]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="text-[#F8F5EF]">Original Colour Preservation</span>
            <input
              type="checkbox"
              checked={draftSettings.color_preservation}
              onChange={(e) =>
                commitSettingsChange({
                  ...draftSettings,
                  color_preservation: e.target.checked,
                })
              }
              className="accent-[#C9B79F]"
            />
          </label>

          {draftSettings.mode === 'advanced' && (
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-[#F8F5EF]">
                2x Resampling{' '}
                <span className="block text-[10px] text-[#8D7662]">
                  Increases pixel size only; does not invent detail
                </span>
              </span>
              <input
                type="checkbox"
                checked={draftSettings.upscale_2x}
                onChange={(e) =>
                  commitSettingsChange({ ...draftSettings, upscale_2x: e.target.checked })
                }
                className="accent-[#C9B79F]"
              />
            </label>
          )}
        </div>

        <button
          type="button"
          disabled={processing}
          onClick={() => commitSettingsChange(draftSettings)}
          className="w-full rounded-full bg-[#8D7662] py-2 font-label text-xs font-semibold text-[#F8F5EF] transition-colors hover:bg-[#5E4732] disabled:opacity-50"
        >
          {processing ? 'Processing Derived Copy…' : 'Apply Current Settings'}
        </button>
      </div>

      {/* Quality Audit & Safeguards */}
      {latestResult && (
        <div className="rounded-xl border border-[#3B3025] bg-[#1D1712] p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-label text-[11px] font-bold tracking-wider text-[#C9B79F] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              Preservation Audit
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                latestResult.audit.safeguard_passed
                  ? 'bg-[#3D5A42]/60 text-[#B6E2BA]'
                  : 'bg-[#8D7662]/50 text-[#F8F5EF]'
              }`}
            >
              {latestResult.audit.safeguard_passed ? 'Faithful' : 'Review Recommended'}
            </span>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-[#251E17] p-2">
              <dt className="text-[#8D7662]">SSIM Similarity</dt>
              <dd className="font-semibold text-[#F8F5EF]">{latestResult.audit.ssim}</dd>
            </div>
            <div className="rounded-lg bg-[#251E17] p-2">
              <dt className="text-[#8D7662]">Mean Delta E</dt>
              <dd className="font-semibold text-[#F8F5EF]">{latestResult.audit.mean_delta_e}</dd>
            </div>
            <div className="rounded-lg bg-[#251E17] p-2">
              <dt className="text-[#8D7662]">Glare Outcome</dt>
              <dd className="font-semibold text-[#F8F5EF]">{latestResult.glare_outcome}</dd>
            </div>
            <div className="rounded-lg bg-[#251E17] p-2">
              <dt className="text-[#8D7662]">Edge Ratio</dt>
              <dd className="font-semibold text-[#F8F5EF]">
                {latestResult.audit.edge_preservation_ratio}x
              </dd>
            </div>
          </dl>

          {latestResult.face_warning && (
            <p className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-[#251E17] p-2 text-[11px] text-[#C9B79F]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{latestResult.face_warning}</span>
            </p>
          )}

          {latestResult.audit.warnings.map((w) => (
            <div
              key={w}
              className="mt-2 flex items-start gap-1.5 rounded-lg border border-[#8D7662]/50 bg-[#251E17] p-2 text-[11px] text-[#F1E9DC]"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9B79F]" />
              <div>
                <p>{w}</p>
                {historyIndex > 0 && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="mt-1 font-semibold text-[#C9B79F] underline"
                  >
                    Undo last adjustment
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Transparent Processing History */}
      {latestResult && (
        <div className="rounded-xl border border-[#3B3025] bg-[#1D1712] p-4">
          <span className="flex items-center gap-1.5 font-label text-[11px] font-bold tracking-wider text-[#C9B79F] uppercase">
            <History className="h-3.5 w-3.5" />
            Transparent History
          </span>
          <ul className="mt-2.5 space-y-2">
            {latestResult.history.map((entry) => (
              <li key={entry.step + entry.label} className="flex items-start gap-2 text-[11px]">
                <CheckCircle2
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    entry.applied ? 'text-[#B6E2BA]' : 'text-[#8D7662]'
                  }`}
                />
                <div>
                  <p className="font-medium text-[#F8F5EF]">{entry.label}</p>
                  <p className="text-[#8D7662]">{entry.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#1D1712] text-[#F8F5EF]">
      {/* TOP BAR */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3B3025] bg-[#251E17] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link
            to="/digitize"
            className="flex items-center gap-2 rounded-lg px-2 py-1 text-[#F8F5EF] hover:bg-[#3B3025]"
          >
            <Aperture className="h-5 w-5 text-[#C9B79F]" />
            <span className="font-display text-base font-semibold tracking-wide">REVIVE</span>
          </Link>
          <span className="hidden h-4 w-px bg-[#3B3025] sm:block" />
          {sessions.length > 1 ? (
            <select
              aria-label="Select uploaded photograph"
              value={activeSession.upload.photo_id}
              onChange={(e) => setActivePhotoId(e.target.value)}
              className="rounded-lg border border-[#3B3025] bg-[#1D1712] px-2.5 py-1 text-xs text-[#F8F5EF]"
            >
              {sessions.map((s) => (
                <option key={s.upload.photo_id} value={s.upload.photo_id}>
                  {s.upload.filename}
                </option>
              ))}
            </select>
          ) : (
            <span className="max-w-[200px] truncate font-label text-xs font-medium text-[#C9B79F]">
              {activeSession.upload.filename}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={historyIndex <= 0 || processing}
            onClick={handleUndo}
            aria-label="Undo"
            className="inline-flex items-center gap-1 rounded-lg border border-[#3B3025] bg-[#1D1712] px-2.5 py-1.5 font-label text-xs text-[#F8F5EF] hover:bg-[#3B3025] disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            disabled={historyIndex >= historyStack.length - 1 || processing}
            onClick={handleRedo}
            aria-label="Redo"
            className="inline-flex items-center gap-1 rounded-lg border border-[#3B3025] bg-[#1D1712] px-2.5 py-1.5 font-label text-xs text-[#F8F5EF] hover:bg-[#3B3025] disabled:opacity-40"
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Redo</span>
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#3B3025] bg-[#1D1712] px-2.5 py-1.5 font-label text-xs text-[#C9B79F] hover:bg-[#3B3025] hover:text-[#F8F5EF]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={() => saveDialogRef.current?.showModal()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#8D7662] px-3.5 py-1.5 font-label text-xs font-medium text-[#F8F5EF] hover:bg-[#3B3025]"
          >
            <FolderHeart className="h-3.5 w-3.5" />
            Save
          </button>

          <button
            type="button"
            onClick={() => navigate('/export')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8D7662] px-4 py-1.5 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#5E4732]"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </header>

      {/* MAIN STUDIO WORKSPACE */}
      <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* LEFT TOOL RAIL */}
        <aside
          aria-label="Studio tools"
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#3B3025] bg-[#251E17] p-2 lg:w-52 lg:flex-col lg:border-r lg:border-b-0 lg:p-3"
        >
          {LEFT_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  setActiveTool(tool.id);
                  if (tool.id === 'original') setViewMode('original');
                  else if (tool.id !== 'crop' && viewMode === 'original') setViewMode('split');
                }}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 font-label text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#5E4732] text-[#F8F5EF]'
                    : 'text-[#C9B79F] hover:bg-[#3B3025] hover:text-[#F8F5EF]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </aside>

        {/* CENTER VIEWPORT */}
        <main id="main-content" className="relative flex flex-1 flex-col justify-between p-4 sm:p-6">
          {processError && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-[#8D7662] bg-[#32291A] px-4 py-2 text-xs text-[#F1E9DC]"
            >
              {processError}
            </div>
          )}

          <div className="flex-1">
            {activeTool === 'crop' ? (
              <div className="space-y-3">
                <CornerCropOverlay
                  darkSurface
                  imageSrc={originalSrc}
                  corners={cornersForCrop}
                  onChange={(next) => setDraftSettings({ ...draftSettings, corners: next })}
                  onResetAuto={async () => {
                    const res = await fetch(originalSrc);
                    const blob = await res.blob();
                    const det = await detectBoundaries(blob);
                    setDraftSettings({ ...draftSettings, corners: det.corners });
                  }}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => {
                      commitSettingsChange({
                        ...draftSettings,
                        corners: cornersForCrop,
                        apply_perspective_correction: true,
                      });
                      setActiveTool('clarity');
                    }}
                    className="rounded-full bg-[#8D7662] px-5 py-2 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#5E4732]"
                  >
                    Apply Updated Boundaries
                  </button>
                </div>
              </div>
            ) : activeTool === 'info' ? (
              <div className="mx-auto max-w-xl rounded-2xl border border-[#3B3025] bg-[#251E17] p-6">
                <h1 className="font-editorial text-2xl font-semibold text-[#F8F5EF]">
                  Photograph Technical Profile
                </h1>
                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="flex justify-between border-b border-[#3B3025] pb-2">
                    <dt className="text-[#8D7662]">Source Filename</dt>
                    <dd>{activeSession.upload.filename}</dd>
                  </div>
                  <div className="flex justify-between border-b border-[#3B3025] pb-2">
                    <dt className="text-[#8D7662]">Original Dimensions</dt>
                    <dd>
                      {analysis.width} &times; {analysis.height} px ({analysis.megapixels} MP)
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-[#3B3025] pb-2">
                    <dt className="text-[#8D7662]">Aspect Ratio</dt>
                    <dd>{analysis.aspect_ratio}</dd>
                  </div>
                  <div className="flex justify-between border-b border-[#3B3025] pb-2">
                    <dt className="text-[#8D7662]">Detected Blur Type</dt>
                    <dd className="capitalize">{analysis.blur_type.replace('_', ' ')}</dd>
                  </div>
                  <div className="flex justify-between border-b border-[#3B3025] pb-2">
                    <dt className="text-[#8D7662]">Noise &amp; Grain</dt>
                    <dd className="capitalize">
                      {analysis.noise_level}{' '}
                      {analysis.estimated_film_grain ? '(film grain preserved)' : ''}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8D7662]">Exposure &amp; Glare</dt>
                    <dd className="capitalize">
                      {analysis.exposure_status.replace('_', ' ')} • Glare: {analysis.glare_severity}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <ComparisonSlider
                darkSurface
                originalSrc={baselineSrc}
                processedSrc={processedSrc}
                originalLabel="Original Crop"
                processedLabel="Digitized"
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                zoom={zoom}
              />
            )}
          </div>

          {/* Center Zoom & Mobile Settings Trigger */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 rounded-full border border-[#3B3025] bg-[#251E17] px-2 py-1">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                className="rounded-full p-1 text-[#C9B79F] hover:bg-[#3B3025] hover:text-[#F8F5EF]"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="px-2 font-label text-[11px] font-medium text-[#F8F5EF]"
              >
                Fit ({Math.round(zoom * 100)}%)
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                className="rounded-full p-1 text-[#C9B79F] hover:bg-[#3B3025] hover:text-[#F8F5EF]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            {processing && (
              <span className="inline-flex items-center gap-1.5 font-label text-xs text-[#C9B79F]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Updating derived copy&hellip;
              </span>
            )}

            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#5E4732] px-4 py-2 font-label text-xs font-semibold text-[#F8F5EF] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Restoration Settings
            </button>
          </div>
        </main>

        {/* RIGHT INSPECTOR PANEL (Desktop) */}
        <aside
          aria-label="Restoration settings and analysis"
          className="hidden w-88 shrink-0 overflow-y-auto border-l border-[#3B3025] bg-[#251E17] p-4 lg:block"
        >
          {controlsPanelContent}
        </aside>
      </div>

      {/* BOTTOM METADATA BAR */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#3B3025] bg-[#251E17] px-4 py-2 font-label text-[11px] text-[#C9B79F]">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Original: {analysis.width} &times; {analysis.height} px
          </span>
          <span>
            Digitized:{' '}
            {latestResult
              ? `${latestResult.processed_dimensions[0]} × ${latestResult.processed_dimensions[1]} px`
              : 'Calculating…'}
          </span>
          <span>Zoom: {Math.round(zoom * 100)}%</span>
        </div>
        <div className="flex items-center gap-2">
          <Maximize className="h-3 w-3" />
          <span>{processing ? 'Processing…' : 'Ready • Immutable source retained'}</span>
        </div>
      </footer>

      {/* Mobile Bottom Sheet for Restoration Settings */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 lg:hidden">
          <div className="max-h-[82vh] overflow-y-auto rounded-t-2xl border-t border-[#3B3025] bg-[#251E17] p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[#3B3025] pb-3">
              <span className="font-editorial text-xl font-semibold text-[#F8F5EF]">
                Restoration Controls
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close settings sheet"
                className="rounded-full p-1 text-[#C9B79F] hover:bg-[#3B3025]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {controlsPanelContent}
          </div>
        </div>
      )}

      {/* Save to Memories Modal */}
      <dialog ref={saveDialogRef} aria-labelledby="studio-save-title">
        <div className="p-6">
          <div className="flex items-center justify-between border-b border-[#B8A795]/40 pb-3">
            <h1 id="studio-save-title" className="font-editorial text-2xl font-semibold text-[#32291A]">
              Archive in My Memories
            </h1>
            <form method="dialog">
              <button type="submit" aria-label="Close" className="p-1 text-[#8D7662]">
                <X className="h-5 w-5" />
              </button>
            </form>
          </div>
          <form onSubmit={handleSaveQuickMemory} className="mt-4 space-y-3">
            <div>
              <label htmlFor="st-mem-title" className="block font-label text-xs font-semibold text-[#5E4732]">
                Memory Title
              </label>
              <input
                id="st-mem-title"
                type="text"
                required
                value={memTitle}
                onChange={(e) => setMemTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/60 px-3 py-2 text-sm text-[#32291A]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="st-mem-date" className="block font-label text-xs font-semibold text-[#5E4732]">
                  Year / Date
                </label>
                <input
                  id="st-mem-date"
                  type="text"
                  placeholder="e.g. 1994"
                  value={memDate}
                  onChange={(e) => setMemDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/60 px-3 py-2 text-sm text-[#32291A]"
                />
              </div>
              <div>
                <label htmlFor="st-mem-album" className="block font-label text-xs font-semibold text-[#5E4732]">
                  Album
                </label>
                <select
                  id="st-mem-album"
                  value={memAlbum}
                  onChange={(e) => setMemAlbum(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#B8A795] bg-[#F1E9DC]/60 px-3 py-2 text-sm text-[#32291A]"
                >
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {memSaved ? (
              <p className="rounded-lg bg-[#F1E9DC] p-3 text-xs font-medium text-[#5E4732]">
                Saved! View anytime in My Memories.
              </p>
            ) : (
              <button
                type="submit"
                className="w-full rounded-full bg-[#5E4732] py-2.5 font-label text-sm font-semibold text-[#F8F5EF] hover:bg-[#32291A]"
              >
                Save to Archive
              </button>
            )}
          </form>
        </div>
      </dialog>
    </div>
  );
};

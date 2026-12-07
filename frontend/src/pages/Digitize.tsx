import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { CameraScanner } from '../components/CameraScanner/CameraScanner';
import { CornerCropOverlay } from '../components/PhotoDetector/CornerCropOverlay';
import { PhotoUploader } from '../components/PhotoUploader/PhotoUploader';
import { ScanGuidelines } from '../components/ScanGuidelines/ScanGuidelines';
import { useStudio } from '../context/StudioContext';
import {
  detectBoundaries,
  processPhotograph,
  resolveApiUrl,
  uploadPhotographWithProgress,
} from '../services/api';
import type { CornerPoint, PhotoUploadResponse } from '../types/revive';

export const Digitize: React.FC = () => {
  const navigate = useNavigate();
  const { sessions, activeSession, addUploadedPhotos, setActivePhotoId, updateSessionResult } =
    useStudio();

  const [inputMode, setInputMode] = useState<'upload' | 'camera'>('upload');
  const [cameraActive, setCameraActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [applyingCrop, setApplyingCrop] = useState(false);

  const [editableCorners, setEditableCorners] = useState<
    [CornerPoint, CornerPoint, CornerPoint, CornerPoint] | null
  >(null);

  const handleUploadFiles = async (files: File[]) => {
    setError(null);
    setUploading(true);
    setProgress(5);
    try {
      const uploaded: PhotoUploadResponse[] = [];
      for (let i = 0; i < files.length; i++) {
        const res = await uploadPhotographWithProgress(files[i], files[i].name, (pct) => {
          const overall = Math.round(((i + pct / 100) / files.length) * 100);
          setProgress(overall);
        });
        uploaded.push(res);
      }
      addUploadedPhotos(uploaded);
      if (uploaded[0]) {
        setEditableCorners(uploaded[0].analysis.boundary_detection.corners);
      }
      setCameraActive(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload photograph.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleUseSample = async (samplePath: string, sampleName: string) => {
    setError(null);
    setUploading(true);
    setProgress(15);
    try {
      const res = await fetch(samplePath);
      const blob = await res.blob();
      const file = new File([blob], `${sampleName.toLowerCase().replace(/\s+/g, '_')}.jpg`, {
        type: 'image/jpeg',
      });
      await handleUploadFiles([file]);
    } catch {
      setError('Could not load sample photograph.');
      setUploading(false);
    }
  };

  const currentCorners =
    editableCorners ??
    activeSession?.settings.corners ??
    activeSession?.upload.analysis.boundary_detection.corners ??
    null;

  const handleResetAutoCorners = async () => {
    if (!activeSession) return;
    try {
      const origRes = await fetch(resolveApiUrl(activeSession.upload.original_url));
      const blob = await origRes.blob();
      const detected = await detectBoundaries(blob);
      setEditableCorners(detected.corners);
    } catch {
      setEditableCorners(activeSession.upload.analysis.boundary_detection.corners);
    }
  };

  const handleOpenInStudio = async () => {
    if (!activeSession || !currentCorners) return;
    setApplyingCrop(true);
    setError(null);
    try {
      const nextSettings = {
        ...activeSession.settings,
        corners: currentCorners,
        apply_perspective_correction: true,
      };
      const result = await processPhotograph(activeSession.upload.photo_id, nextSettings);
      updateSessionResult(activeSession.upload.photo_id, nextSettings, result);
      navigate('/editor');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Processing failed.');
    } finally {
      setApplyingCrop(false);
    }
  };

  const analysis = activeSession?.upload.analysis;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Source Mode Switcher */}
      <div className="flex flex-col gap-5 border-b border-[#B8A795]/50 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
            Digitization Workspace
          </p>
          <h1 className="mt-1 font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
            Bring a printed photograph into focus.
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Digitization input source"
          className="inline-flex self-start rounded-full border border-[#B8A795] bg-[#F8F5EF] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === 'upload'}
            onClick={() => {
              setInputMode('upload');
              setCameraActive(false);
            }}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-label text-xs font-semibold transition-colors ${
              inputMode === 'upload'
                ? 'bg-[#5E4732] text-[#F8F5EF]'
                : 'text-[#32291A] hover:bg-[#F1E9DC]'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Files
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === 'camera'}
            onClick={() => setInputMode('camera')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-label text-xs font-semibold transition-colors ${
              inputMode === 'camera'
                ? 'bg-[#5E4732] text-[#F8F5EF]'
                : 'text-[#32291A] hover:bg-[#F1E9DC]'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Camera Scan
          </button>
        </div>
      </div>

      {/* Input Section */}
      <div className="mt-8">
        {inputMode === 'upload' ? (
          <PhotoUploader
            onFilesSelected={handleUploadFiles}
            onUseSample={handleUseSample}
            isUploading={uploading}
            uploadProgress={progress}
            error={error}
          />
        ) : cameraActive ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-semibold text-[#32291A]">
                Live Camera Scanner
              </h2>
              <button
                type="button"
                onClick={() => setCameraActive(false)}
                className="font-label text-xs font-semibold text-[#5E4732] underline"
              >
                View Instructions
              </button>
            </div>
            <CameraScanner
              onCaptured={(file) => handleUploadFiles([file])}
              onFallbackUpload={() => {
                setInputMode('upload');
                setCameraActive(false);
              }}
            />
          </div>
        ) : (
          <ScanGuidelines
            onStartCamera={() => setCameraActive(true)}
            onSwitchToUpload={() => setInputMode('upload')}
          />
        )}
      </div>

      {/* Multi-file Session Queue */}
      {sessions.length > 1 && (
        <div className="mt-8 rounded-2xl border border-[#B8A795]/65 bg-[#F8F5EF] p-4">
          <p className="font-label text-xs font-semibold tracking-wider text-[#8D7662] uppercase">
            Uploaded Session Queue ({sessions.length})
          </p>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
            {sessions.map((s) => {
              const selected = s.upload.photo_id === activeSession?.upload.photo_id;
              return (
                <button
                  key={s.upload.photo_id}
                  type="button"
                  onClick={() => {
                    setActivePhotoId(s.upload.photo_id);
                    setEditableCorners(
                      s.settings.corners ?? s.upload.analysis.boundary_detection.corners,
                    );
                  }}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl border p-2 text-left transition-colors ${
                    selected
                      ? 'border-[#5E4732] bg-[#F1E9DC]'
                      : 'border-[#B8A795]/50 bg-[#F8F5EF] hover:bg-[#F1E9DC]/60'
                  }`}
                >
                  <img
                    src={resolveApiUrl(s.upload.original_url)}
                    alt=""
                    className="h-11 w-11 rounded-md object-cover"
                  />
                  <div className="max-w-[140px]">
                    <p className="truncate font-label text-xs font-semibold text-[#32291A]">
                      {s.upload.filename}
                    </p>
                    <p className="text-[11px] text-[#8D7662]">
                      {s.upload.analysis.width} &times; {s.upload.analysis.height}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Pre-Processing Analysis + Interactive Boundary Adjustment */}
      {activeSession && analysis && currentCorners && (
        <section
          aria-labelledby="boundary-analysis-heading"
          className="mt-10 rounded-2xl border border-[#B8A795]/75 bg-[#F8F5EF] p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-[#B8A795]/45 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-label text-xs font-semibold tracking-[0.14em] text-[#8D7662] uppercase">
                Stage 2 • Boundary Detection &amp; Quality Audit
              </p>
              <h2
                id="boundary-analysis-heading"
                className="mt-1 font-editorial text-3xl font-semibold text-[#32291A]"
              >
                Inspect Boundaries &amp; Photo Analysis
              </h2>
            </div>

            <button
              type="button"
              disabled={applyingCrop}
              onClick={handleOpenInStudio}
              className="inline-flex items-center gap-2 rounded-full bg-[#5E4732] px-6 py-3 font-label text-sm font-semibold text-[#F8F5EF] shadow-xs transition-colors hover:bg-[#32291A] disabled:opacity-50"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {applyingCrop ? 'Isolating & Opening Studio…' : 'Confirm Boundaries & Open Studio'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12">
            {/* Interactive 4-corner boundary adjuster */}
            <div className="lg:col-span-7">
              <CornerCropOverlay
                imageSrc={resolveApiUrl(activeSession.upload.original_url)}
                corners={currentCorners}
                onChange={setEditableCorners}
                onResetAuto={handleResetAutoCorners}
              />
            </div>

            {/* Honest Pre-Processing Photo Analysis Card */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-[#B8A795]/60 bg-[#F1E9DC]/70 p-5">
                <h3 className="flex items-center gap-2 font-label text-xs font-bold tracking-wider text-[#5E4732] uppercase">
                  <Eye className="h-4 w-4" />
                  Photo Analysis
                </h3>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#8D7662]">Photograph detection</dt>
                    <dd className="font-semibold text-[#32291A]">
                      {analysis.boundary_detection.detected
                        ? `Successful (${Math.round(analysis.boundary_detection.photo_area_ratio * 100)}% of frame)`
                        : 'Full frame'}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#B8A795]/30 pt-2">
                    <dt className="text-[#8D7662]">Perspective tilt</dt>
                    <dd className="font-semibold text-[#32291A]">
                      {analysis.boundary_detection.tilt_degrees < 2
                        ? 'Minimal'
                        : analysis.boundary_detection.tilt_degrees < 8
                          ? `Moderate (${analysis.boundary_detection.tilt_degrees}°)`
                          : `Noticeable (${analysis.boundary_detection.tilt_degrees}°)`}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#B8A795]/30 pt-2">
                    <dt className="text-[#8D7662]">Glare</dt>
                    <dd className="font-semibold capitalize text-[#32291A]">
                      {analysis.glare_severity}
                      {analysis.glare_area_pct > 0 ? ` (${analysis.glare_area_pct}%)` : ''}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#B8A795]/30 pt-2">
                    <dt className="text-[#8D7662]">Focus / Blur</dt>
                    <dd className="font-semibold text-[#32291A]">
                      {analysis.blur_type.replace('_', ' ')} (Laplacian {analysis.sharpness_score})
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#B8A795]/30 pt-2">
                    <dt className="text-[#8D7662]">Noise &amp; Film Grain</dt>
                    <dd className="font-semibold capitalize text-[#32291A]">
                      {analysis.noise_level}
                      {analysis.estimated_film_grain ? ' (natural grain detected)' : ''}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#B8A795]/30 pt-2">
                    <dt className="text-[#8D7662]">Resolution</dt>
                    <dd className="font-semibold text-[#32291A]">
                      {analysis.width} &times; {analysis.height} px ({analysis.aspect_ratio})
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#B8A795]/30 pt-2">
                    <dt className="text-[#8D7662]">Colour Preservation</dt>
                    <dd className="font-semibold text-[#32291A]">
                      Enabled {analysis.is_monochrome ? '(Monochrome locked)' : ''}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#B8A795]/30 pt-2">
                    <dt className="text-[#8D7662]">Face Protection</dt>
                    <dd className="font-semibold text-[#32291A]">
                      {analysis.faces_detected > 0
                        ? `Active (${analysis.faces_detected} region${analysis.faces_detected > 1 ? 's' : ''})`
                        : 'Enabled'}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Recommended Actions */}
              <div className="rounded-xl border border-[#B8A795]/60 bg-[#F8F5EF] p-4">
                <p className="flex items-center gap-1.5 font-label text-xs font-bold tracking-wider text-[#5E4732] uppercase">
                  <ShieldCheck className="h-4 w-4" />
                  Adaptive Recommendation ({analysis.recommended_mode})
                </p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-[#32291A]/90">
                  {analysis.recommended_actions.map((act) => (
                    <li key={act} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#5E4732]" />
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Honest Guidance & Warnings */}
              {(analysis.guidance_messages.length > 0 || analysis.face_detail_warning) && (
                <div className="space-y-2">
                  {analysis.guidance_messages.map((msg) => (
                    <div
                      key={msg}
                      className="flex items-start gap-2 rounded-xl border border-[#C9B79F] bg-[#F1E9DC] px-3.5 py-2.5 text-xs text-[#32291A]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#5E4732]" />
                      <span>{msg}</span>
                    </div>
                  ))}
                  {analysis.face_detail_warning && (
                    <div className="flex items-start gap-2 rounded-xl border border-[#8D7662] bg-[#F1E9DC] px-3.5 py-2.5 text-xs text-[#5E4732]">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{analysis.face_detail_warning}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

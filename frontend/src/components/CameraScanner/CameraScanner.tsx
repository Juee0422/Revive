import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  SwitchCamera,
  Upload,
} from 'lucide-react';
import { analyzeScanFrame } from '../../services/api';
import type { CornerPoint, ScanFrameAnalysis } from '../../types/revive';

interface CameraScannerProps {
  onCaptured: (file: File) => void;
  onFallbackUpload?: () => void;
}

type SmartStatus = ScanFrameAnalysis['status'];

const STATUS_META: Record<
  SmartStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  adjusting: {
    label: 'Adjusting',
    badgeClass: 'bg-[#8D7662]/90 text-[#F8F5EF]',
    dotClass: 'bg-[#F8F5EF]',
  },
  detecting: {
    label: 'Detecting',
    badgeClass: 'bg-[#5E4732]/90 text-[#F8F5EF]',
    dotClass: 'bg-[#C9B79F]',
  },
  almost_ready: {
    label: 'Almost ready',
    badgeClass: 'bg-[#6F5841]/95 text-[#F8F5EF]',
    dotClass: 'bg-[#F1E9DC]',
  },
  ready_to_capture: {
    label: 'Ready to capture',
    badgeClass: 'bg-[#3D5A42]/95 text-[#F8F5EF]',
    dotClass: 'bg-[#B6E2BA]',
  },
};

export const CameraScanner: React.FC<CameraScannerProps> = ({
  onCaptured,
  onFallbackUpload,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement>(null);
  const prevGrayRef = useRef<Uint8Array | null>(null);
  const stableStreakRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const busyAnalyzeRef = useRef(false);

  const [permissionState, setPermissionState] = useState<
    'idle' | 'requesting' | 'active' | 'denied' | 'unsupported'
  >('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [autoCapture, setAutoCapture] = useState(false);
  const [capturing, setCapturing] = useState(false);

  const [liveState, setLiveState] = useState<{
    status: SmartStatus;
    guidance: string;
    corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint] | null;
    glare: boolean;
    blurry: boolean;
    motionDelta: number;
    brightness: number;
  }>({
    status: 'detecting',
    guidance: 'Align your printed photograph inside the corner frame.',
    corners: null,
    glare: false,
    blurry: false,
    motionDelta: 0,
    brightness: 128,
  });

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user', deviceId?: string) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermissionState('unsupported');
        setErrorMsg(
          'Your browser does not expose live camera capture in this context. Please upload a photograph instead.',
        );
        return;
      }

      stopStream();
      setPermissionState('requesting');
      setErrorMsg(null);

      try {
        const videoConstraints: MediaTrackConstraints = deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const enumerated = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = enumerated.filter((d) => d.kind === 'videoinput');
        setDevices(videoInputs);

        setPermissionState('active');
      } catch (err) {
        setPermissionState('denied');
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(
          msg.includes('Permission') || msg.includes('NotAllowed')
            ? 'Camera access was denied. Enable camera permission in your browser settings or upload a photo.'
            : `Could not start camera (${msg}). You can switch cameras or upload a photograph directly.`,
        );
      }
    },
    [stopStream],
  );

  useEffect(() => {
    startCamera(facingMode);
    return () => stopStream();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const captureSnapshot = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || capturing) return;
    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.96),
      );
      if (blob) {
        const file = new File([blob], `revive_scan_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        stopStream();
        onCaptured(file);
      }
    } finally {
      setCapturing(false);
    }
  }, [capturing, onCaptured, stopStream]);

  // Continuous local motion + lighting check + backend boundary/glare analysis loop
  useEffect(() => {
    if (permissionState !== 'active') return;

    let cancelled = false;
    const interval = window.setInterval(async () => {
      const video = videoRef.current;
      const canvas = analysisCanvasRef.current;
      if (!video || !canvas || video.videoWidth === 0 || busyAnalyzeRef.current) return;

      const w = 320;
      const h = Math.max(180, Math.round((video.videoHeight / video.videoWidth) * w));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);

      // Fast client-side motion delta between frames
      const imgData = ctx.getImageData(0, 0, w, h).data;
      const curGray = new Uint8Array(w * h);
      let sumL = 0;
      for (let i = 0, p = 0; i < curGray.length; i++, p += 4) {
        const lum = Math.round(0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2]);
        curGray[i] = lum;
        sumL += lum;
      }
      const meanBrightness = sumL / curGray.length;

      let motionDelta = 0;
      if (prevGrayRef.current && prevGrayRef.current.length === curGray.length) {
        let diffSum = 0;
        for (let i = 0; i < curGray.length; i += 4) {
          diffSum += Math.abs(curGray[i] - prevGrayRef.current[i]);
        }
        motionDelta = diffSum / (curGray.length / 4);
      }
      prevGrayRef.current = curGray;

      // Excessive movement short-circuit before hitting backend
      if (motionDelta > 13.5) {
        stableStreakRef.current = 0;
        setLiveState((prev) => ({
          ...prev,
          status: 'adjusting',
          guidance: 'Hold the camera steady — movement detected.',
          motionDelta,
          brightness: meanBrightness,
        }));
        return;
      }

      busyAnalyzeRef.current = true;
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', 0.8),
        );
        if (!blob || cancelled) return;
        const result = await analyzeScanFrame(blob);
        if (cancelled) return;

        setLiveState({
          status: result.status,
          guidance: result.guidance,
          corners: result.corners,
          glare: result.glare_detected,
          blurry: result.is_blurry,
          motionDelta,
          brightness: result.brightness,
        });

        if (result.status === 'ready_to_capture' && motionDelta < 4.5) {
          stableStreakRef.current += 1;
          if (autoCapture && stableStreakRef.current >= 2) {
            stableStreakRef.current = 0;
            captureSnapshot();
          }
        } else {
          stableStreakRef.current = 0;
        }
      } catch {
        // Fallback if backend temporarily unreachable: use local brightness/motion guidance
        setLiveState((prev) => ({
          ...prev,
          status: meanBrightness < 55 ? 'adjusting' : 'almost_ready',
          guidance:
            meanBrightness < 55
              ? 'Lighting is too dark. Move to brighter diffused light.'
              : 'Align the printed photograph inside the guide and tap Capture.',
          brightness: meanBrightness,
          motionDelta,
        }));
      } finally {
        busyAnalyzeRef.current = false;
      }
    }, 850);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [permissionState, autoCapture, captureSnapshot]);

  const switchCamera = () => {
    if (devices.length > 1) {
      const currentIdx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
      const nextDevice = devices[(currentIdx + 1) % devices.length];
      setSelectedDeviceId(nextDevice.deviceId);
      startCamera(facingMode, nextDevice.deviceId);
    } else {
      const nextMode = facingMode === 'environment' ? 'user' : 'environment';
      setFacingMode(nextMode);
      startCamera(nextMode);
    }
  };

  const badge = STATUS_META[liveState.status];

  return (
    <div className="overflow-hidden rounded-2xl border border-[#B8A795] bg-[#1D1712] text-[#F8F5EF] shadow-lg">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3B3025] bg-[#251E17] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-label text-xs font-semibold transition-colors ${badge.badgeClass}`}
          >
            <span className={`h-2 w-2 rounded-full ${badge.dotClass}`} />
            {badge.label}
          </span>
          <span className="text-xs text-[#C9B79F]" role="status" aria-live="polite">
            {liveState.guidance}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#3B3025] bg-[#1D1712] px-3 py-1 text-xs text-[#F8F5EF]">
            <input
              type="checkbox"
              checked={autoCapture}
              onChange={(e) => setAutoCapture(e.target.checked)}
              className="accent-[#8D7662]"
            />
            Auto-capture when steady
          </label>
          <button
            type="button"
            onClick={switchCamera}
            aria-label="Switch camera"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#3B3025] bg-[#1D1712] px-3 py-1 font-label text-xs font-medium text-[#F8F5EF] hover:bg-[#3B3025]"
          >
            <SwitchCamera className="h-3.5 w-3.5" />
            Switch
          </button>
        </div>
      </div>

      {/* Camera Viewport */}
      <div className="relative aspect-[4/3] w-full bg-[#120E0B] sm:aspect-[16/10]">
        <video
          ref={videoRef}
          playsInline
          muted
          className="h-full w-full object-cover"
        />
        <canvas ref={analysisCanvasRef} className="hidden" />

        {/* Live Alignment Guide + Detected Quadrilateral Overlay */}
        {permissionState === 'active' && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Static subtle framing corner brackets */}
            <path d="M10 18 V10 H18" fill="none" stroke="rgba(248,245,239,0.55)" strokeWidth="0.6" />
            <path d="M82 10 H90 V18" fill="none" stroke="rgba(248,245,239,0.55)" strokeWidth="0.6" />
            <path d="M90 82 V90 H82" fill="none" stroke="rgba(248,245,239,0.55)" strokeWidth="0.6" />
            <path d="M18 90 H10 V82" fill="none" stroke="rgba(248,245,239,0.55)" strokeWidth="0.6" />

            {/* Live detected print quadrilateral */}
            {liveState.corners && (
              <polygon
                points={liveState.corners.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                fill={
                  liveState.status === 'ready_to_capture'
                    ? 'rgba(182, 226, 186, 0.12)'
                    : 'rgba(201, 183, 159, 0.12)'
                }
                stroke={liveState.status === 'ready_to_capture' ? '#B6E2BA' : '#C9B79F'}
                strokeWidth="0.65"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
        )}

        {/* Permission / Loading / Error Overlays */}
        {permissionState === 'requesting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#1D1712]/90 p-6 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#C9B79F]" />
            <p className="mt-3 font-editorial text-xl">Preparing your camera&hellip;</p>
            <p className="mt-1 text-xs text-[#C9B79F]">
              Please approve camera access in your browser prompt if asked.
            </p>
          </div>
        )}

        {(permissionState === 'denied' || permissionState === 'unsupported') && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#1D1712]/95 p-6 text-center">
            <AlertTriangle className="h-9 w-9 text-[#C9B79F]" />
            <h3 className="mt-3 font-editorial text-2xl text-[#F8F5EF]">
              Camera Unavailable
            </h3>
            <p className="mt-2 max-w-md text-sm text-[#C9B79F]">{errorMsg}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => startCamera(facingMode)}
                className="inline-flex items-center gap-2 rounded-full border border-[#8D7662] px-4 py-2 font-label text-xs font-medium text-[#F8F5EF] hover:bg-[#3B3025]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Camera
              </button>
              {onFallbackUpload && (
                <button
                  type="button"
                  onClick={onFallbackUpload}
                  className="inline-flex items-center gap-2 rounded-full bg-[#8D7662] px-5 py-2 font-label text-xs font-semibold text-[#F8F5EF] hover:bg-[#5E4732]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Photograph Instead
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Shutter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#3B3025] bg-[#251E17] px-5 py-4">
        <div className="flex items-center gap-4 text-xs text-[#C9B79F]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Glare: {liveState.glare ? 'Detected' : 'Clear'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Stability: {liveState.motionDelta < 5 ? 'Steady' : 'Moving'}
          </span>
        </div>

        <button
          type="button"
          disabled={permissionState !== 'active' || capturing}
          onClick={captureSnapshot}
          className="inline-flex items-center gap-2.5 rounded-full bg-[#F8F5EF] px-7 py-3 font-label text-sm font-semibold text-[#32291A] shadow-md transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Camera className="h-4 w-4 text-[#5E4732]" />
          {capturing ? 'Capturing…' : 'Capture Photograph'}
        </button>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Laptop, Smartphone, CheckCircle2, AlertCircle } from 'lucide-react';
import { CameraAlignmentDiagram } from '../Decorations/VintageIllustrations';

interface ScanGuidelinesProps {
  onStartCamera: () => void;
  onSwitchToUpload?: () => void;
}

const GENERAL_INSTRUCTIONS = [
  'Place the printed photograph on a flat surface.',
  'Use a plain, non-reflective background (like matte wood or cloth).',
  'Clean the camera lens gently before scanning.',
  'Make sure the entire photograph is completely visible.',
  'Avoid shadows from hands or your device falling over the photograph.',
  'Keep the camera parallel to the photograph.',
  'Avoid using flash.',
  'Ensure sufficient natural or diffused room lighting.',
];

const DESKTOP_INSTRUCTIONS = [
  'Place the printed photograph on a flat desk or hold steadily parallel to the webcam.',
  'Position the webcam directly above or facing the photograph cleanly.',
  'Keep the camera and photograph parallel so edges remain straight.',
  'Ensure the entire photograph fits inside the live alignment guide.',
  'Avoid excessive distance or sudden movement.',
  'If your webcam is awkward for overhead scanning, upload a phone photo instead.',
];

const MOBILE_INSTRUCTIONS = [
  'Use your rear camera for the sharpest optical focus.',
  'Hold the phone directly above the printed photograph.',
  'Keep the photograph parallel to the camera lens.',
  'Move closer until the photograph occupies most of the scanning frame.',
  'Do not cut off any edges or white borders.',
  'Angle away from overhead bulbs to avoid glossy paper glare.',
];

export const ScanGuidelines: React.FC<ScanGuidelinesProps> = ({
  onStartCamera,
  onSwitchToUpload,
}) => {
  const isLikelyMobile =
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches;
  const [deviceTab, setDeviceTab] = useState<'desktop' | 'mobile'>(
    isLikelyMobile ? 'mobile' : 'desktop',
  );

  return (
    <div className="rounded-2xl border border-[#B8A795]/70 bg-[#F8F5EF] p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-xl">
          <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
            Camera Capture Guide
          </p>
          <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#32291A] sm:text-4xl">
            Let&rsquo;s capture your photograph.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#32291A]/80 sm:text-base">
            Follow a few simple steps to get the clearest, glare-free digital result.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onStartCamera}
            className="rounded-full bg-[#5E4732] px-6 py-3 font-label text-sm font-semibold text-[#F8F5EF] shadow-xs transition-colors hover:bg-[#32291A]"
          >
            Open Live Camera Scanner
          </button>
          {onSwitchToUpload && (
            <button
              type="button"
              onClick={onSwitchToUpload}
              className="rounded-full border border-[#8D7662] bg-[#F1E9DC] px-5 py-3 font-label text-sm font-medium text-[#32291A] transition-colors hover:bg-[#C9B79F]/40"
            >
              Upload Existing Photo Instead
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* General Checklist */}
        <div className="rounded-xl border border-[#B8A795]/50 bg-[#F1E9DC]/65 p-5 lg:col-span-5">
          <h3 className="font-label text-xs font-bold tracking-wider text-[#5E4732] uppercase">
            General Instructions
          </h3>
          <ol className="mt-3.5 space-y-2.5">
            {GENERAL_INSTRUCTIONS.map((item, idx) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-[#32291A]/90">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#5E4732] font-label text-[11px] font-semibold text-[#F8F5EF]">
                  {idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Device-specific Illustrated Guide */}
        <div className="rounded-xl border border-[#B8A795]/50 bg-[#F1E9DC]/45 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B8A795]/40 pb-3">
            <h3 className="font-label text-xs font-bold tracking-wider text-[#5E4732] uppercase">
              Device-Specific Scanning Tips
            </h3>
            <div role="tablist" aria-label="Device scanning guide" className="inline-flex rounded-full border border-[#B8A795] bg-[#F8F5EF] p-0.5">
              <button
                type="button"
                role="tab"
                aria-selected={deviceTab === 'desktop'}
                onClick={() => setDeviceTab('desktop')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-medium transition-colors ${
                  deviceTab === 'desktop'
                    ? 'bg-[#5E4732] text-[#F8F5EF]'
                    : 'text-[#5E4732] hover:bg-[#F1E9DC]'
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                Laptop / Desktop
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deviceTab === 'mobile'}
                onClick={() => setDeviceTab('mobile')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-medium transition-colors ${
                  deviceTab === 'mobile'
                    ? 'bg-[#5E4732] text-[#F8F5EF]'
                    : 'text-[#5E4732] hover:bg-[#F1E9DC]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Mobile / Tablet
              </button>
            </div>
          </div>

          <div className="mt-4 grid items-center gap-5 sm:grid-cols-2">
            <ul className="space-y-2.5 text-sm text-[#32291A]/90">
              {(deviceTab === 'desktop' ? DESKTOP_INSTRUCTIONS : MOBILE_INSTRUCTIONS).map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5E4732]" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col items-center justify-center rounded-xl border border-[#B8A795]/40 bg-[#F8F5EF] p-3">
              <CameraAlignmentDiagram variant={deviceTab} />
              <p className="mt-2 flex items-center gap-1.5 text-center text-[11px] text-[#8D7662]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {deviceTab === 'desktop'
                  ? 'Keep the photograph flat and inside the corner markers.'
                  : 'Hold steady above the print with natural side lighting.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

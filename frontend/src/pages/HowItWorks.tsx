import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Check,
  Crop,
  Layers,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ComparisonSlider } from '../components/ComparisonSlider/ComparisonSlider';
import { CornerCropOverlay } from '../components/PhotoDetector/CornerCropOverlay';
import type { CornerPoint } from '../types/revive';

const PIPELINE_STAGES = [
  {
    id: 1,
    title: '1. Physical Photo Capture',
    desc: 'Capture with guided alignment or upload a photo of your print. EXIF orientation and ICC profiles are retained while the original remains untouched.',
    icon: Camera,
  },
  {
    id: 2,
    title: '2. Boundary Detection',
    desc: 'Edge, Lab colour-gradient, and contour detectors locate the four corners of the printed picture, separating it from desks, fingers, and album pages.',
    icon: Crop,
  },
  {
    id: 3,
    title: '3. Perspective Correction',
    desc: 'The detected quadrilateral is rectified into a true rectangle using Lanczos4 resampling while preserving the print’s natural physical aspect ratio.',
    icon: Layers,
  },
  {
    id: 4,
    title: '4. Capture-Quality Correction',
    desc: 'Recoverable glossy glare, uneven room light, and sensor noise are conservatively attenuated—while facial regions and film grain are protected.',
    icon: Sparkles,
  },
  {
    id: 5,
    title: '5. Final Digital Output',
    desc: 'A quality audit measures SSIM, Delta E, and edge preservation so you export a faithful photograph—never an AI-altered imitation.',
    icon: ShieldCheck,
  },
];

const DOES_LIST = [
  'Detects printed photograph edges and removes surroundings',
  'Corrects perspective skew without stretching faces or objects',
  'Attenuates recoverable glossy paper glare conservatively',
  'Balances uneven room-light falloff while keeping original scene shadows',
  'Protects facial geometry, expressions, skin texture, and natural film grain',
  'Reports honestly when blur or clipped glare cannot be recovered',
];

const NEVER_LIST = [
  'Never generates synthetic faces or alters expressions',
  'Never smooths skin or makes people look younger/older',
  'Never replaces backgrounds or invents missing objects',
  'Never automatically colorizes black-and-white photographs',
  'Never applies cinematic LUTs or heavy AI sharpening halos',
  'Never modifies or overwrites your original uploaded image',
];

export const HowItWorks: React.FC = () => {
  const [activeStage, setActiveStage] = useState(2);
  const [demoCorners, setDemoCorners] = useState<
    [CornerPoint, CornerPoint, CornerPoint, CornerPoint]
  >([
    { x: 0.21, y: 0.14 },
    { x: 0.81, y: 0.18 },
    { x: 0.78, y: 0.84 },
    { x: 0.17, y: 0.79 },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mx-auto max-w-3xl text-center">
        <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
          The Preservation Pipeline
        </p>
        <h1 className="mt-2 font-editorial text-4xl font-semibold text-[#32291A] sm:text-6xl">
          From a little piece of paper to a lifetime of pixels.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#32291A]/80">
          REVIVE separates physical capture problems from the photograph itself—correcting angles, glare, and surroundings while treating every face, tone, and grain particle as sacred.
        </p>
      </div>

      {/* 5-Stage Interactive Walkthrough */}
      <section className="mt-14 rounded-3xl border border-[#B8A795]/70 bg-[#F8F5EF] p-6 shadow-sm sm:p-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            <h2 className="font-editorial text-2xl font-semibold text-[#32291A]">
              Explore Each Stage
            </h2>
            {PIPELINE_STAGES.map((stage) => {
              const Icon = stage.icon;
              const selected = activeStage === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveStage(stage.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-[#5E4732] bg-[#5E4732] text-[#F8F5EF]'
                      : 'border-[#B8A795]/50 bg-[#F1E9DC]/65 text-[#32291A] hover:bg-[#EAE0CE]'
                  }`}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-label text-xs font-bold">{stage.title}</p>
                    <p className={`mt-1 text-xs leading-relaxed ${selected ? 'text-[#F1E9DC]' : 'text-[#32291A]/80'}`}>
                      {stage.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-center lg:col-span-7">
            {activeStage === 2 ? (
              <div className="rounded-2xl border border-[#B8A795]/60 bg-[#F1E9DC]/60 p-4">
                <p className="mb-2 font-label text-xs font-semibold text-[#5E4732]">
                  Interactive Demo — Drag the 4 corner markers on the tilted print:
                </p>
                <CornerCropOverlay
                  imageSrc="/samples/sample-table-scan.jpg"
                  corners={demoCorners}
                  onChange={setDemoCorners}
                  onResetAuto={() =>
                    setDemoCorners([
                      { x: 0.21, y: 0.14 },
                      { x: 0.81, y: 0.18 },
                      { x: 0.78, y: 0.84 },
                      { x: 0.17, y: 0.79 },
                    ])
                  }
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-[#B8A795]/60 bg-[#F1E9DC]/60 p-4">
                <p className="mb-2 font-label text-xs font-semibold text-[#5E4732]">
                  {activeStage === 1
                    ? 'Raw Physical Capture vs Isolated Digital Result'
                    : 'Compare Original Capture & Transformed Digital Print'}
                </p>
                <ComparisonSlider
                  originalSrc="/samples/sample-table-scan.jpg"
                  processedSrc="/samples/sample-garden-clean.jpg"
                  originalLabel="Captured Physical Print"
                  processedLabel="Digitized Result"
                  viewMode={activeStage === 1 ? 'original' : activeStage === 5 ? 'processed' : 'split'}
                  allowFullscreen={false}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* What REVIVE Does vs Never Does */}
      <section className="mt-14 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#B8A795]/70 bg-[#F8F5EF] p-6 sm:p-8">
          <h2 className="font-editorial text-3xl font-semibold text-[#32291A]">
            What REVIVE Does
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-[#32291A]/90">
            {DOES_LIST.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5E4732]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#B8A795]/70 bg-[#EAE0CE]/65 p-6 sm:p-8">
          <h2 className="font-editorial text-3xl font-semibold text-[#32291A]">
            What REVIVE Never Does
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-[#32291A]/90">
            {NEVER_LIST.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-[#8D7662]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="mt-12 text-center">
        <Link
          to="/digitize"
          className="inline-flex items-center gap-2 rounded-full bg-[#5E4732] px-7 py-3.5 font-label text-sm font-semibold text-[#F8F5EF] hover:bg-[#32291A]"
        >
          Try Digitize Workspace Now
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
};

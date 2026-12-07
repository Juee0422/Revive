import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  Check,
  Crop,
  Download,
  HeartHandshake,
  Palette,
  ShieldCheck,
  Sparkles,
  SunMedium,
} from 'lucide-react';
import { ComparisonSlider } from '../components/ComparisonSlider/ComparisonSlider';
import {
  DriedBotanicalSVG,
  FilmCassetteSVG,
  PostageStampSVG,
  TapeStrip,
  VintageCameraSVG,
} from '../components/Decorations/VintageIllustrations';

const STORY_GALLERY = [
  {
    src: '/samples/sample-garden-clean.jpg',
    caption: 'Lakeside walk, Summer ’73',
    note: 'Kodachrome print',
    rot: '-rotate-2',
  },
  {
    src: '/samples/sample-picnic-lakeshore.jpg',
    caption: 'By the water, early morning',
    note: '35mm archive',
    rot: 'rotate-1',
  },
  {
    src: '/samples/sample-monochrome.jpg',
    caption: 'Watering geraniums on the porch',
    note: 'Silver-gelatin print',
    rot: '-rotate-1',
  },
];

const CAPTURE_PROBLEMS = [
  'Harsh reflections from overhead room lighting',
  'Tilted or angled camera perspective',
  'Slight handheld capture blur',
  'Visible table surfaces, fingers, and album edges',
  'Uneven illumination across glossy paper',
  'Faded or low-resolution phone snapshots of prints',
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Capture or Upload',
    desc: 'Photograph your printed picture with guided camera alignment or upload an existing photo from your device.',
    icon: Camera,
  },
  {
    num: '02',
    title: 'Detect & Digitize',
    desc: 'Identify the actual photograph boundaries, remove surrounding surfaces, and correct perspective naturally.',
    icon: Crop,
  },
  {
    num: '03',
    title: 'Restore Clarity',
    desc: 'Reduce capture noise, soften glossy glare, and refine clarity while protecting faces, grain, and colour.',
    icon: Sparkles,
  },
  {
    num: '04',
    title: 'Preserve',
    desc: 'Compare side-by-side against the untouched original, download high-resolution files, and archive into albums.',
    icon: Download,
  },
];

const PRINCIPLES = [
  {
    title: 'Original faces stay original',
    desc: 'No face swapping, no skin smoothing, and no synthetic eye or smile reconstruction.',
    icon: ShieldCheck,
  },
  {
    title: 'Original colours stay original',
    desc: 'Warm vintage hues and black-and-white tones are locked in CIELAB space—never regraded or auto-colorized.',
    icon: Palette,
  },
  {
    title: 'Original expressions stay original',
    desc: 'Every glance, wrinkle, and imperfect candid moment remains completely true to the negative.',
    icon: HeartHandshake,
  },
  {
    title: 'Only technical quality is improved',
    desc: 'Perspective tilt, surrounding clutter, mild capture noise, and recoverable glare are corrected conservatively.',
    icon: SunMedium,
  },
];

export const Home: React.FC = () => {
  return (
    <div className="overflow-x-clip">
      {/* HERO SECTION */}
      <section className="relative mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8 lg:pb-24 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="lg:col-span-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#B8A795]/70 bg-[#F8F5EF] px-3.5 py-1 font-label text-xs font-semibold tracking-[0.14em] text-[#5E4732] uppercase">
              Identity-Preserving Photo Archive
            </span>

            <h1 className="mt-5 font-editorial text-5xl leading-[1.05] font-semibold tracking-tight text-[#32291A] sm:text-6xl lg:text-[4.25rem]">
              Some moments deserve to last forever.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#32291A]/85 sm:text-lg">
              Those old photographs hold stories, expressions and memories that deserve to be preserved. Bring them into the digital world without losing what makes them special.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/digitize"
                className="inline-flex items-center gap-2 rounded-full bg-[#5E4732] px-7 py-3.5 font-label text-sm font-semibold text-[#F8F5EF] shadow-sm transition-all hover:bg-[#32291A]"
              >
                Preserve a Memory
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/how-it-works"
                className="inline-flex items-center gap-2 rounded-full border border-[#8D7662] bg-[#F8F5EF] px-6 py-3.5 font-label text-sm font-semibold text-[#32291A] transition-colors hover:bg-[#C9B79F]/35"
              >
                Discover How It Works
              </Link>
            </div>

            <p className="mt-6 font-display text-sm italic text-[#8D7662]">
              &ldquo;Your memories, beautifully preserved.&rdquo; — From paper memories to timeless digital photographs.
            </p>
          </motion.div>

          {/* Animated Scrapbook Hero Composition */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, ease: 'easeOut', delay: 0.1 }}
            className="relative mx-auto w-full max-w-lg lg:col-span-6"
          >
            {/* Subtle warm backdrop card */}
            <div className="relative rounded-3xl border border-[#B8A795]/55 bg-beige-sepia p-6 sm:p-10 shadow-sm">
              {/* Film strip top border */}
              <div className="mb-4 rounded-sm bg-[#32291A] px-2 py-1 opacity-85" aria-hidden="true">
                <div className="film-sprockets" />
              </div>

              {/* Dried botanical accent (top-right) */}
              <div
                className="animate-float-slow pointer-events-none absolute -top-8 -right-4 hidden sm:block"
                style={{ '--base-rot': '10deg' } as React.CSSProperties}
              >
                <DriedBotanicalSVG className="h-32 w-24 opacity-85" />
              </div>

              {/* Postage stamp (top-left) */}
              <div className="pointer-events-none absolute -top-6 -left-5 hidden -rotate-6 sm:block">
                <PostageStampSVG label="REVIVE" year="1991" className="h-24 w-20 drop-shadow-xs" />
              </div>

              {/* Main Vintage Polaroid Frame */}
              <div className="relative mx-auto max-w-sm rotate-[1.5deg]">
                <TapeStrip className="mx-auto -mb-2.5 -rotate-2" />
                <div className="polaroid-card rounded-sm p-3.5 pb-6">
                  <div className="overflow-hidden border border-[#B8A795]/40 bg-[#EAE0CE]">
                    <img
                      src="/samples/sample-garden-clean.jpg"
                      alt="Digitized vintage garden photograph inside a Polaroid frame"
                      fetchPriority="high"
                      width={900}
                      height={640}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="font-hand text-2xl text-[#32291A]">
                      Lakeside afternoon, ’73
                    </span>
                    <span className="font-label text-[10px] tracking-widest text-[#8D7662] uppercase">
                      No. 014
                    </span>
                  </div>
                </div>
              </div>

              {/* Vintage Camera & Film Cassette accents */}
              <div className="mt-5 flex items-center justify-between px-2">
                <div className="flex items-center gap-2">
                  <FilmCassetteSVG className="h-14 w-16 opacity-90" />
                  <span className="font-hand text-lg text-[#5E4732]">
                    35mm colour print
                  </span>
                </div>
                <VintageCameraSVG className="h-20 w-24 opacity-90" />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION A: EMOTIONAL INTRODUCTION */}
      <section className="border-y border-[#B8A795]/45 bg-[#F8F5EF]/75 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
              Every photograph has a story.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#32291A]/80 sm:text-lg">
              Years may pass, colours may fade and paper may age. But the moments captured in those photographs remain worth preserving.
            </p>
          </div>

          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {STORY_GALLERY.map((item) => (
              <figure
                key={item.caption}
                className={`polaroid-card group relative rounded-sm p-3.5 pb-6 ${item.rot} hover:rotate-0`}
              >
                <TapeStrip className="mx-auto -mt-6 mb-2 rotate-1 opacity-85" />
                <div className="overflow-hidden border border-[#B8A795]/40 bg-[#EAE0CE]">
                  <img
                    src={item.src}
                    alt={item.caption}
                    loading="lazy"
                    width={800}
                    height={600}
                    className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="font-hand text-xl text-[#32291A]">{item.caption}</span>
                  <span className="font-label text-[11px] text-[#8D7662]">{item.note}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION B: THE PROBLEM & BEFORE/AFTER */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
              Why a quick phone snap falls short
            </p>
            <h2 className="mt-2 font-editorial text-4xl font-semibold leading-tight text-[#32291A] sm:text-5xl">
              Your memories deserve more than a photograph of a photograph.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#32291A]/80 sm:text-base">
              Taking a quick picture of a printed album page often captures the table, uneven lighting, skewed angles, and distracting glare alongside the memory itself.
            </p>

            <ul className="mt-6 space-y-2.5">
              {CAPTURE_PROBLEMS.map((problem) => (
                <li key={problem} className="flex items-start gap-2.5 text-sm text-[#32291A]/90">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5E4732]" />
                  <span>{problem}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#B8A795]/70 bg-[#F8F5EF] p-4 shadow-sm sm:p-5">
              <ComparisonSlider
                originalSrc="/samples/sample-table-scan.jpg"
                processedSrc="/samples/sample-garden-clean.jpg"
                originalLabel="Captured Physical Print"
                processedLabel="Isolated & Digitized"
                allowFullscreen={false}
              />
              <p className="mt-3 text-center text-xs text-[#8D7662]">
                Drag the divider to see surrounding wood, skew, and glossy glare transformed into a clean digital print.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION C: HOW REVIVE WORKS */}
      <section className="border-y border-[#B8A795]/45 bg-[#EAE0CE]/55 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
              Four Measured Steps
            </p>
            <h2 className="mt-2 font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
              How REVIVE Works
            </h2>
          </div>

          <div className="relative mt-12 grid gap-6 md:grid-cols-4">
            {/* Horizontal connecting line on desktop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-10 right-12 left-12 hidden h-px bg-[#B8A795] md:block"
            />

            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="relative flex flex-col rounded-2xl border border-[#B8A795]/65 bg-[#F8F5EF] p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#8D7662]/50 bg-[#F1E9DC] text-[#5E4732]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-label text-xs font-bold tracking-[0.16em] text-[#8D7662]">
                      STEP {step.num}
                    </span>
                  </div>
                  <h3 className="mt-4 font-editorial text-2xl font-semibold text-[#32291A]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#32291A]/80">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION D: WHAT MAKES REVIVE DIFFERENT */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
            Our Preservation Charter
          </p>
          <h2 className="mt-2 font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
            Preserving the photograph, not changing its story.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#B8A795]/65 bg-[#F8F5EF] p-6 transition-colors hover:border-[#8D7662]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5E4732] text-[#F8F5EF]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-editorial text-2xl font-semibold text-[#32291A]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#32291A]/80">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION E: FINAL CTA */}
      <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-[#8D7662]/50 bg-cognac-mahogany px-6 py-14 text-center text-[#F8F5EF] shadow-md sm:px-12">
          <h2 className="font-editorial text-4xl font-semibold sm:text-5xl">
            Let&rsquo;s bring your memories home.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#F1E9DC]/90 sm:text-base">
            Start by scanning a printed photograph with your camera or uploading one from your family archive.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/digitize"
              className="inline-flex items-center gap-2 rounded-full bg-[#F8F5EF] px-7 py-3.5 font-label text-sm font-semibold text-[#32291A] transition-colors hover:bg-[#F1E9DC]"
            >
              <Check className="h-4 w-4 text-[#5E4732]" />
              Start Preserving Memories
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

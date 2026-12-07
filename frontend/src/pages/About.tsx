import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import {
  DriedBotanicalSVG,
  PostageStampSVG,
  VintageCameraSVG,
} from '../components/Decorations/VintageIllustrations';

export const About: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#B8A795]/70 bg-[#F8F5EF] p-8 shadow-sm sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#B8A795] bg-[#F1E9DC] px-3.5 py-1 font-label text-xs font-semibold text-[#5E4732]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Archival Philosophy
          </span>
          <PostageStampSVG label="REVIVE" year="ARCHIVE" className="h-20 w-16 opacity-80" />
        </div>

        <h1 className="mt-5 font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
          Keep the memory. Improve the photograph.
        </h1>

        <div className="mt-6 space-y-5 text-base leading-relaxed text-[#32291A]/85">
          <p>
            Old printed photographs carry irreplaceable physical history—an afternoon in a grandparent&rsquo;s garden, a faded school portrait, a candid laugh captured on 35mm film. When families photograph those prints with a phone or webcam, room-light glare, angled perspective, and surrounding tables get in the way.
          </p>
          <p>
            Many modern tools respond by running generative face models that invent eyelashes, smooth out natural skin texture, shift warm analog colours into clinical modern tones, or quietly rewrite a loved one&rsquo;s expression.
          </p>
          <p className="font-editorial text-2xl italic text-[#5E4732]">
            &ldquo;REVIVE was built on a simpler promise: a digitized photograph should look like the exact same photograph—just cleanly freed from the physical artifacts of re-photographing paper.&rdquo;
          </p>
          <p>
            Every stage in REVIVE—from quadrilateral boundary isolation and aspect-preserving perspective rectification to face-protected denoising and CIELAB colour locking—is deterministic, transparent, reversible, and audited against your untouched original source.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t border-[#B8A795]/45 pt-8">
          <div className="flex items-center gap-4">
            <VintageCameraSVG className="h-16 w-20 opacity-85" />
            <DriedBotanicalSVG className="h-20 w-14 opacity-80" />
          </div>

          <Link
            to="/digitize"
            className="inline-flex items-center gap-2 rounded-full bg-[#5E4732] px-7 py-3.5 font-label text-sm font-semibold text-[#F8F5EF] hover:bg-[#32291A]"
          >
            Preserve a Photograph
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};

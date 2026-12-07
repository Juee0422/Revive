import React from 'react';
import { Link } from 'react-router-dom';
import { Aperture } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#B8A795]/50 bg-[#EAE0CE] pb-20 pt-12 text-[#32291A] md:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="film-sprockets mb-8 rounded-sm bg-[#32291A]/85 px-2 opacity-20" aria-hidden="true" />

        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <Aperture className="h-5 w-5 text-[#5E4732]" />
              <span className="font-display text-xl font-semibold tracking-wide">REVIVE</span>
            </div>
            <p className="mt-2 font-editorial text-lg italic text-[#5E4732]">
              &ldquo;Your memories, beautifully preserved.&rdquo;
            </p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#32291A]/80">
              From paper memories to timeless digital photographs. REVIVE preserves original faces, colours, and photographic character—never recreating or altering the people you love.
            </p>
          </div>

          <div>
            <h2 className="font-label text-xs font-semibold tracking-[0.15em] text-[#5E4732] uppercase">
              Studio
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/digitize" className="text-[#32291A]/85 hover:text-[#5E4732]">
                  Digitize &amp; Upload
                </Link>
              </li>
              <li>
                <Link to="/scanner" className="text-[#32291A]/85 hover:text-[#5E4732]">
                  Camera Scanner
                </Link>
              </li>
              <li>
                <Link to="/memories" className="text-[#32291A]/85 hover:text-[#5E4732]">
                  My Memories Archive
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-label text-xs font-semibold tracking-[0.15em] text-[#5E4732] uppercase">
              Philosophy
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/how-it-works" className="text-[#32291A]/85 hover:text-[#5E4732]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-[#32291A]/85 hover:text-[#5E4732]">
                  Preservation Standards
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#B8A795]/45 pt-6 text-xs text-[#8D7662] sm:flex-row sm:items-center">
          <p>REVIVE — Keep the memory. Improve the photograph.</p>
          <p className="font-hand text-base text-[#5E4732]">Archival edition • Identity-preserving pipeline</p>
        </div>
      </div>
    </footer>
  );
};

import React, { useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Aperture, BookOpen, Camera, FolderHeart, Home, Menu, Sparkles, User, X } from 'lucide-react';
import { isSupabaseConfigured } from '../../services/supabaseClient';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/digitize', label: 'Digitize' },
  { to: '/memories', label: 'My Memories' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
];

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const accountDialogRef = useRef<HTMLDialogElement>(null);
  const location = useLocation();

  // Hide global nav chrome inside distraction-free full editor route if preferred,
  // or keep minimal header — Editor has its own dark mahogany top studio bar!
  const isEditorRoute = location.pathname.startsWith('/editor');
  if (isEditorRoute) return null;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#B8A795]/45 bg-[#F1E9DC]/92 backdrop-blur-sm">
        <a
          href="#main-content"
          className="visually-hidden focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#5E4732] focus:px-4 focus:py-2 focus:text-sm focus:text-[#F8F5EF]"
        >
          Skip to main content
        </a>

        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo */}
          <Link to="/" className="group flex items-center gap-2.5 text-[#32291A] no-underline">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#8D7662]/50 bg-[#F8F5EF] shadow-xs transition-transform duration-200 group-hover:scale-105">
              <Aperture className="h-5 w-5 text-[#5E4732]" strokeWidth={1.7} />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-xl font-semibold tracking-wide text-[#32291A]">
                REVIVE
              </span>
              <span className="font-label text-[10px] tracking-[0.18em] text-[#8D7662] uppercase">
                Preservation Studio
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-full px-4 py-1.5 font-label text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#5E4732] text-[#F8F5EF]'
                      : 'text-[#32291A]/85 hover:bg-[#C9B79F]/35 hover:text-[#32291A]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <Link
              to="/scanner"
              className="hidden items-center gap-1.5 rounded-full border border-[#8D7662]/50 bg-[#F8F5EF] px-3.5 py-1.5 font-label text-xs font-semibold text-[#5E4732] transition-colors hover:bg-[#C9B79F]/30 lg:inline-flex"
            >
              <Camera className="h-3.5 w-3.5" />
              Scan with Camera
            </Link>

            <button
              type="button"
              onClick={() => accountDialogRef.current?.showModal()}
              aria-label="Open archive account and storage preferences"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#B8A795] bg-[#F8F5EF] text-[#5E4732] transition-colors hover:bg-[#C9B79F]/35"
            >
              <User className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B8A795] bg-[#F8F5EF] text-[#32291A] md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileOpen && (
          <nav
            aria-label="Mobile menu"
            className="border-t border-[#B8A795]/40 bg-[#F8F5EF] px-4 py-3 md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-lg px-3.5 py-2.5 font-label text-sm font-medium ${
                        isActive ? 'bg-[#5E4732] text-[#F8F5EF]' : 'text-[#32291A] hover:bg-[#F1E9DC]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink
                  to="/scanner"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3.5 py-2.5 font-label text-sm font-medium text-[#5E4732] hover:bg-[#F1E9DC]"
                >
                  Camera Scanner
                </NavLink>
              </li>
            </ul>
          </nav>
        )}
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Quick mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[#B8A795]/60 bg-[#F8F5EF]/95 px-2 py-1.5 backdrop-blur-sm md:hidden"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-label ${
              isActive ? 'font-semibold text-[#5E4732]' : 'text-[#8D7662]'
            }`
          }
        >
          <Home className="h-4 w-4" />
          Home
        </NavLink>
        <NavLink
          to="/digitize"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-label ${
              isActive ? 'font-semibold text-[#5E4732]' : 'text-[#8D7662]'
            }`
          }
        >
          <Sparkles className="h-4 w-4" />
          Digitize
        </NavLink>
        <NavLink
          to="/scanner"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-label ${
              isActive ? 'font-semibold text-[#5E4732]' : 'text-[#8D7662]'
            }`
          }
        >
          <Camera className="h-4 w-4" />
          Scan
        </NavLink>
        <NavLink
          to="/memories"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-label ${
              isActive ? 'font-semibold text-[#5E4732]' : 'text-[#8D7662]'
            }`
          }
        >
          <FolderHeart className="h-4 w-4" />
          Memories
        </NavLink>
        <NavLink
          to="/how-it-works"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-label ${
              isActive ? 'font-semibold text-[#5E4732]' : 'text-[#8D7662]'
            }`
          }
        >
          <BookOpen className="h-4 w-4" />
          Guide
        </NavLink>
      </nav>

      {/* Archive Account & Privacy Dialog */}
      <dialog ref={accountDialogRef} aria-labelledby="account-dialog-title">
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#B8A795]/40 pb-4">
            <div>
              <h1 id="account-dialog-title" className="font-editorial text-2xl font-semibold text-[#32291A]">
                Archive &amp; Privacy Profile
              </h1>
              <p className="mt-0.5 text-sm text-[#8D7662]">
                Local-first archival workspace with optional cloud sync.
              </p>
            </div>
            <form method="dialog">
              <button
                type="submit"
                aria-label="Close dialog"
                className="rounded-full p-1.5 text-[#8D7662] hover:bg-[#F1E9DC] hover:text-[#32291A]"
              >
                <X className="h-5 w-5" />
              </button>
            </form>
          </div>

          <div className="mt-4 space-y-4 text-sm text-[#32291A]">
            <div className="rounded-xl border border-[#B8A795]/50 bg-[#F1E9DC]/65 p-4">
              <p className="font-label text-xs font-semibold tracking-wider text-[#5E4732] uppercase">
                Storage Mode
              </p>
              <p className="mt-1 font-medium">
                {isSupabaseConfigured
                  ? 'Supabase Cloud Archive Connected'
                  : 'Private Local Studio Archive (Active)'}
              </p>
              <p className="mt-1 text-xs text-[#8D7662]">
                Photographs are processed inside your private studio session. Originals remain immutable and are only saved to My Memories when you explicitly choose to archive them.
              </p>
            </div>

            <div className="rounded-xl border border-[#B8A795]/50 bg-[#F8F5EF] p-4">
              <p className="font-label text-xs font-semibold tracking-wider text-[#5E4732] uppercase">
                Preservation Guarantee
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-[#32291A]/85">
                <li>• Original facial identity, expressions, and proportions are never altered.</li>
                <li>• Black-and-white photographs are never automatically colorized.</li>
                <li>• Every operation is deterministic, reversible, and logged transparently.</li>
              </ul>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <form method="dialog">
              <button
                type="submit"
                autoFocus
                className="rounded-full bg-[#5E4732] px-5 py-2 font-label text-sm font-medium text-[#F8F5EF] hover:bg-[#32291A]"
              >
                Done
              </button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
};

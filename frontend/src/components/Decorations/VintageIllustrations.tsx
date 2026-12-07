import React from 'react';

export const VintageCameraSVG: React.FC<{ className?: string }> = ({ className = 'w-28 h-28' }) => (
  <svg
    viewBox="0 0 140 110"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Top shutter & dials */}
    <rect x="26" y="18" width="18" height="8" rx="2" fill="#8D7662" stroke="#32291A" strokeWidth="1.5" />
    <rect x="92" y="15" width="22" height="11" rx="2" fill="#C9B79F" stroke="#32291A" strokeWidth="1.5" />
    <circle cx="35" cy="14" r="3.5" fill="#5E4732" />
    {/* Main camera body */}
    <rect x="14" y="26" width="112" height="68" rx="8" fill="#F8F5EF" stroke="#32291A" strokeWidth="1.8" />
    {/* Leatherette grip band */}
    <rect x="15" y="42" width="110" height="44" fill="#8D7662" fillOpacity="0.28" />
    <line x1="14" y1="42" x2="126" y2="42" stroke="#32291A" strokeWidth="1.4" />
    <line x1="14" y1="86" x2="126" y2="86" stroke="#32291A" strokeWidth="1.4" />
    {/* Viewfinder window */}
    <rect x="26" y="30" width="20" height="9" rx="2" fill="#32291A" fillOpacity="0.85" />
    <circle cx="108" cy="34" r="3" fill="#5E4732" />
    {/* Lens barrel */}
    <circle cx="72" cy="63" r="24" fill="#F8F5EF" stroke="#32291A" strokeWidth="1.8" />
    <circle cx="72" cy="63" r="18" fill="#C9B79F" fillOpacity="0.45" stroke="#32291A" strokeWidth="1.4" />
    <circle cx="72" cy="63" r="12" fill="#32291A" />
    <circle cx="72" cy="63" r="6" fill="#5E4732" />
    <circle cx="67" cy="58" r="2.5" fill="#F8F5EF" fillOpacity="0.7" />
  </svg>
);

export const FilmCassetteSVG: React.FC<{ className?: string }> = ({ className = 'w-20 h-20' }) => (
  <svg
    viewBox="0 0 110 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Leader strip pulling out */}
    <path
      d="M66 36 H102 V76 H76 C70 76 66 72 66 66 V36 Z"
      fill="#5E4732"
      fillOpacity="0.88"
      stroke="#32291A"
      strokeWidth="1.5"
    />
    {[74, 84, 94].map((x) => (
      <React.Fragment key={x}>
        <rect x={x} y="40" width="5" height="4" rx="1" fill="#F1E9DC" />
        <rect x={x} y="68" width="5" height="4" rx="1" fill="#F1E9DC" />
      </React.Fragment>
    ))}
    {/* Canister */}
    <rect x="26" y="14" width="22" height="8" rx="2" fill="#B8A795" stroke="#32291A" strokeWidth="1.5" />
    <rect x="14" y="22" width="46" height="66" rx="4" fill="#F8F5EF" stroke="#32291A" strokeWidth="1.8" />
    <rect x="14" y="34" width="46" height="40" fill="#C9B79F" fillOpacity="0.6" stroke="#32291A" strokeWidth="1.2" />
    <text
      x="37"
      y="51"
      textAnchor="middle"
      fill="#32291A"
      fontSize="8.5"
      fontFamily="Manrope, sans-serif"
      fontWeight="700"
      letterSpacing="0.8"
    >
      35MM
    </text>
    <text
      x="37"
      y="62"
      textAnchor="middle"
      fill="#5E4732"
      fontSize="6.5"
      fontFamily="Manrope, sans-serif"
      fontWeight="600"
    >
      ARCHIVE
    </text>
  </svg>
);

export const DriedBotanicalSVG: React.FC<{ className?: string }> = ({ className = 'w-24 h-32' }) => (
  <svg
    viewBox="0 0 100 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M52 132 C50 100 47 72 48 26"
      stroke="#8D7662"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path d="M49 98 C35 90 25 82 22 72 C34 73 43 82 49 98 Z" fill="#C9B79F" fillOpacity="0.7" stroke="#8D7662" strokeWidth="1.1" />
    <path d="M48 76 C63 68 74 59 77 48 C65 50 55 59 48 76 Z" fill="#B8A795" fillOpacity="0.65" stroke="#8D7662" strokeWidth="1.1" />
    <path d="M48 54 C35 45 27 36 26 26 C37 29 44 39 48 54 Z" fill="#C9B79F" fillOpacity="0.65" stroke="#8D7662" strokeWidth="1.1" />
    {/* Pressed blossoms */}
    <circle cx="48" cy="22" r="7" fill="#F8F5EF" stroke="#8D7662" strokeWidth="1.2" />
    <circle cx="48" cy="22" r="2.8" fill="#5E4732" />
    <circle cx="34" cy="40" r="4.5" fill="#F8F5EF" stroke="#8D7662" strokeWidth="1.1" />
    <circle cx="34" cy="40" r="1.6" fill="#8D7662" />
    <circle cx="64" cy="58" r="4" fill="#F8F5EF" stroke="#8D7662" strokeWidth="1.1" />
    <circle cx="64" cy="58" r="1.5" fill="#8D7662" />
  </svg>
);

export const PostageStampSVG: React.FC<{
  label?: string;
  year?: string;
  className?: string;
}> = ({ label = 'PRESERVED', year = 'ARCHIVE', className = 'w-20 h-24' }) => (
  <svg
    viewBox="0 0 90 108"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="6"
      y="6"
      width="78"
      height="96"
      rx="2"
      fill="#F8F5EF"
      stroke="#B8A795"
      strokeWidth="2"
      strokeDasharray="3 3"
    />
    <rect x="13" y="13" width="64" height="82" fill="#F1E9DC" stroke="#8D7662" strokeWidth="1" />
    <circle cx="45" cy="46" r="17" stroke="#8D7662" strokeWidth="1.2" strokeDasharray="2 2" />
    <path d="M36 48 L43 39 L49 46 L53 41 L57 48 Z" fill="#C9B79F" stroke="#5E4732" strokeWidth="1" />
    <text
      x="45"
      y="76"
      textAnchor="middle"
      fill="#5E4732"
      fontSize="7"
      fontFamily="Manrope, sans-serif"
      fontWeight="700"
      letterSpacing="1.2"
    >
      {label}
    </text>
    <text
      x="45"
      y="87"
      textAnchor="middle"
      fill="#8D7662"
      fontSize="6.5"
      fontFamily="Manrope, sans-serif"
      fontWeight="600"
    >
      {year}
    </text>
  </svg>
);

export const TapeStrip: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none block h-5 w-16 bg-[#E5D7BE]/75 border border-[#C9B79F]/60 shadow-xs ${className}`}
  />
);

export const CameraAlignmentDiagram: React.FC<{ variant: 'desktop' | 'mobile' }> = ({
  variant,
}) => (
  <svg
    viewBox="0 0 320 124"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full h-auto max-w-xs"
    aria-hidden="true"
  >
    {/* Left: Correct parallel */}
    <rect x="8" y="8" width="142" height="108" rx="8" fill="#F8F5EF" stroke="#B8A795" strokeWidth="1.2" />
    <text x="79" y="24" textAnchor="middle" fill="#5E4732" fontSize="9" fontFamily="Manrope, sans-serif" fontWeight="700">
      PARALLEL &amp; DIFFUSED
    </text>
    {/* Table & print */}
    <line x1="24" y1="96" x2="134" y2="96" stroke="#8D7662" strokeWidth="2" />
    <rect x="44" y="88" width="70" height="8" rx="1" fill="#C9B79F" stroke="#32291A" strokeWidth="1" />
    {/* Camera / Phone directly overhead */}
    {variant === 'mobile' ? (
      <rect x="57" y="40" width="44" height="10" rx="2" fill="#32291A" />
    ) : (
      <rect x="64" y="38" width="30" height="14" rx="3" fill="#32291A" />
    )}
    <line x1="79" y1="53" x2="50" y2="87" stroke="#8D7662" strokeWidth="1" strokeDasharray="3 3" />
    <line x1="79" y1="53" x2="108" y2="87" stroke="#8D7662" strokeWidth="1" strokeDasharray="3 3" />
    <circle cx="132" cy="40" r="6" fill="#5E4732" />
    <path d="M129 40 L131 42 L135 38" stroke="#F8F5EF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />

    {/* Right: Avoid tilt & glare */}
    <rect x="170" y="8" width="142" height="108" rx="8" fill="#F8F5EF" stroke="#B8A795" strokeWidth="1.2" />
    <text x="241" y="24" textAnchor="middle" fill="#8D7662" fontSize="9" fontFamily="Manrope, sans-serif" fontWeight="700">
      AVOID TILT &amp; FLASH
    </text>
    <line x1="186" y1="96" x2="296" y2="96" stroke="#8D7662" strokeWidth="2" />
    <rect x="206" y="88" width="70" height="8" rx="1" fill="#C9B79F" stroke="#32291A" strokeWidth="1" />
    <g transform="rotate(-24 220 48)">
      <rect x="205" y="42" width="34" height="10" rx="2" fill="#8D7662" />
    </g>
    {/* Glare rays */}
    <path d="M275 38 L252 86" stroke="#C9B79F" strokeWidth="1.5" />
    <circle cx="275" cy="38" r="5" fill="#C9B79F" />
    <circle cx="294" cy="40" r="6" fill="#8D7662" />
    <path d="M291.5 37.5 L296.5 42.5 M296.5 37.5 L291.5 42.5" stroke="#F8F5EF" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

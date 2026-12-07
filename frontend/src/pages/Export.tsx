import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Upload } from 'lucide-react';
import { ExportPanel } from '../components/ExportPanel/ExportPanel';
import { useStudio } from '../context/StudioContext';

export const ExportPage: React.FC = () => {
  const { activeSession } = useStudio();

  if (!activeSession) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-editorial text-4xl font-semibold text-[#32291A]">
          No photograph ready for export yet
        </h1>
        <p className="mt-3 text-sm text-[#8D7662]">
          Upload or scan a printed photograph first, inspect it in the Restoration Studio, and return here to download.
        </p>
        <Link
          to="/digitize"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#5E4732] px-6 py-3 font-label text-sm font-semibold text-[#F8F5EF]"
        >
          <Upload className="h-4 w-4" />
          Go to Digitize Workspace
        </Link>
      </div>
    );
  }

  const proc = activeSession.latestProcess;
  const origDim: [number, number] = proc?.original_dimensions ?? [
    activeSession.upload.analysis.width,
    activeSession.upload.analysis.height,
  ];
  const procDim: [number, number] = proc?.processed_dimensions ?? origDim;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#B8A795]/50 pb-6">
        <div>
          <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
            Stage 6 • Export &amp; Archive
          </p>
          <h1 className="mt-1 font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
            Your memory is ready to be preserved.
          </h1>
        </div>

        <Link
          to="/editor"
          className="inline-flex items-center gap-2 rounded-full border border-[#8D7662] bg-[#F8F5EF] px-4 py-2 font-label text-xs font-semibold text-[#32291A] hover:bg-[#F1E9DC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Restoration Studio
        </Link>
      </div>

      <ExportPanel
        photoId={activeSession.upload.photo_id}
        filename={activeSession.upload.filename}
        processedUrl={proc?.processed_url ?? activeSession.upload.preview_url}
        baselineUrl={proc?.baseline_url ?? activeSession.upload.preview_url}
        originalUrl={proc?.original_url ?? activeSession.upload.original_url}
        originalDimensions={origDim}
        processedDimensions={procDim}
        preservationReport={proc?.preservation_report}
      />
    </div>
  );
};

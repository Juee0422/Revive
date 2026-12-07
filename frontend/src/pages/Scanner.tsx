import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CameraScanner } from '../components/CameraScanner/CameraScanner';
import { ScanGuidelines } from '../components/ScanGuidelines/ScanGuidelines';
import { useStudio } from '../context/StudioContext';
import { uploadPhotographWithProgress } from '../services/api';

export const Scanner: React.FC = () => {
  const navigate = useNavigate();
  const { addUploadedPhotos } = useStudio();
  const [cameraStarted, setCameraStarted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCaptured = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadPhotographWithProgress(file, file.name);
      addUploadedPhotos([uploaded]);
      navigate('/digitize');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze captured scan.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="font-label text-xs font-semibold tracking-[0.16em] text-[#8D7662] uppercase">
          Smart Print Scanner
        </p>
        <h1 className="mt-1 font-editorial text-4xl font-semibold text-[#32291A] sm:text-5xl">
          Scan your printed photograph
        </h1>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#8D7662] bg-[#F8F5EF] px-4 py-3 text-sm text-[#5E4732]"
        >
          {error}
        </div>
      )}

      {uploading ? (
        <div className="rounded-2xl border border-[#B8A795] bg-[#F8F5EF] p-12 text-center">
          <p className="font-editorial text-2xl text-[#32291A]">
            Detecting photograph boundaries and analyzing quality&hellip;
          </p>
          <p className="mt-2 text-sm text-[#8D7662]">
            Preparing your untouched original copy and perspective alignment.
          </p>
        </div>
      ) : cameraStarted ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCameraStarted(false)}
              className="font-label text-xs font-semibold text-[#5E4732] underline"
            >
              Show Scanning Instructions
            </button>
          </div>
          <CameraScanner
            onCaptured={handleCaptured}
            onFallbackUpload={() => navigate('/digitize')}
          />
        </div>
      ) : (
        <ScanGuidelines
          onStartCamera={() => setCameraStarted(true)}
          onSwitchToUpload={() => navigate('/digitize')}
        />
      )}
    </div>
  );
};

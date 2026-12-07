import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Sparkles, Upload } from 'lucide-react';
import heic2any from 'heic2any';

interface PhotoUploaderProps {
  onFilesSelected: (files: File[]) => void;
  onUseSample?: (samplePath: string, sampleName: string) => void;
  isUploading?: boolean;
  uploadProgress?: number;
  error?: string | null;
}

const UPLOAD_GUIDE = [
  'Make sure the entire printed photograph is visible.',
  'Keep the original picture as large as possible inside the frame.',
  'Avoid uploading images where the photo is tiny in the corner.',
  'Avoid extreme camera angles and heavy room-light glare.',
  'Use the original camera photo rather than a compressed screenshot.',
];

const SAMPLES = [
  {
    name: 'Tilted Print on Oak Desk (Demo Scan)',
    path: '/samples/sample-table-scan.jpg',
    tag: 'Boundaries + Perspective + Glare',
  },
  {
    name: '1970s Summer Family Picnic',
    path: '/samples/sample-seaside.jpg',
    tag: 'Warm Analog Film + Shadow',
  },
  {
    name: 'Silver-Gelatin Porch Portrait',
    path: '/samples/sample-monochrome.jpg',
    tag: 'B&W Non-Colorization Test',
  },
];

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({
  onFilesSelected,
  onUseSample,
  isUploading = false,
  uploadProgress = 0,
  error = null,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [convertingHeic, setConvertingHeic] = useState(false);

  const processFileList = async (list: FileList | File[]) => {
    setLocalError(null);
    const rawFiles = Array.from(list);
    if (rawFiles.length === 0) return;

    const validOut: File[] = [];
    for (const file of rawFiles) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isHeic =
        ext === 'heic' ||
        ext === 'heif' ||
        file.type === 'image/heic' ||
        file.type === 'image/heif';

      if (file.size > 25 * 1024 * 1024) {
        setLocalError(`"${file.name}" exceeds the 25 MB limit.`);
        continue;
      }

      if (isHeic) {
        try {
          setConvertingHeic(true);
          const converted = await heic2any({
            blob: file,
            toType: 'image/jpeg',
            quality: 0.94,
          });
          const blob = Array.isArray(converted) ? converted[0] : converted;
          const jpgName = file.name.replace(/\.(heic|heif)$/i, '.jpg');
          validOut.push(new File([blob], jpgName, { type: 'image/jpeg' }));
        } catch {
          // Fall back to sending raw HEIC to backend pillow-heif decoder
          validOut.push(file);
        } finally {
          setConvertingHeic(false);
        }
        continue;
      }

      const supported =
        file.type.startsWith('image/') ||
        ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
      if (!supported) {
        setLocalError(`Unsupported file "${file.name}". Please upload JPEG, PNG, WebP, or HEIC.`);
        continue;
      }
      validOut.push(file);
    }

    if (validOut.length > 0) {
      onFilesSelected(validOut);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      processFileList(e.dataTransfer.files);
    }
  };

  const displayError = error || localError;

  return (
    <div className="space-y-6">
      {/* Main Vintage Photo-Frame Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-6 text-center transition-all sm:p-10 ${
          isDragging
            ? 'scale-[1.01] border-[#5E4732] bg-[#EAE0CE]'
            : 'border-[#B8A795] bg-[#F8F5EF] hover:border-[#8D7662]'
        }`}
      >
        <input
          ref={inputRef}
          id="revive-photo-upload"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
          className="visually-hidden"
          onChange={(e) => {
            if (e.target.files) processFileList(e.target.files);
            e.target.value = '';
          }}
        />

        <div className="mx-auto flex max-w-lg flex-col items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#B8A795]/70 bg-[#F1E9DC] text-[#5E4732] shadow-xs">
            <ImagePlus className="h-7 w-7" strokeWidth={1.6} />
          </div>

          <h2 className="mt-4 font-editorial text-3xl font-semibold text-[#32291A]">
            Choose a memory to preserve.
          </h2>
          <p className="mt-2 text-sm text-[#32291A]/80 sm:text-base">
            Upload a photograph of your printed picture from your gallery or computer. We&rsquo;ll detect its edges and turn it into a clean digital image.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <label
              htmlFor="revive-photo-upload"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#5E4732] px-6 py-3 font-label text-sm font-semibold text-[#F8F5EF] shadow-xs transition-colors hover:bg-[#32291A]"
            >
              <Upload className="h-4 w-4" />
              Select Photograph(s)
            </label>
          </div>

          <p className="mt-4 font-label text-xs text-[#8D7662]">
            Drag &amp; drop single or multiple files • Supports JPG, PNG, WebP, HEIC (up to 25 MB)
          </p>

          {(isUploading || convertingHeic) && (
            <div className="mt-5 w-full max-w-sm">
              <div className="flex items-center justify-between text-xs font-medium text-[#5E4732]">
                <span>
                  {convertingHeic
                    ? 'Decoding HEIC image…'
                    : uploadProgress < 90
                      ? 'Uploading safely…'
                      : 'Running pre-processing analysis…'}
                </span>
                <span>{convertingHeic ? '' : `${uploadProgress}%`}</span>
              </div>
              <progress
                max={100}
                value={convertingHeic ? undefined : uploadProgress}
                className="mt-1.5 h-2 w-full overflow-hidden rounded-full accent-[#5E4732]"
              />
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-[#8D7662]/50 bg-[#F1E9DC] px-4 py-2.5 text-left text-xs text-[#5E4732]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{displayError}</span>
            </div>
          )}
        </div>
      </div>

      {/* Upload Guide + Try Sample Scans */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#B8A795]/60 bg-[#F8F5EF] p-5 lg:col-span-7">
          <h3 className="font-editorial text-xl font-semibold text-[#32291A]">
            Get the best result from your photograph.
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-[#32291A]/85">
            {UPLOAD_GUIDE.map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5E4732]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {onUseSample && (
          <div className="rounded-2xl border border-[#B8A795]/60 bg-[#F1E9DC]/75 p-5 lg:col-span-5">
            <h3 className="flex items-center gap-1.5 font-editorial text-xl font-semibold text-[#32291A]">
              <Sparkles className="h-4 w-4 text-[#5E4732]" />
              Try an Archival Sample
            </h3>
            <p className="mt-1 text-xs text-[#8D7662]">
              Test boundary isolation, perspective correction, and preservation checks immediately.
            </p>
            <div className="mt-3 space-y-2">
              {SAMPLES.map((sample) => (
                <button
                  key={sample.path}
                  type="button"
                  disabled={isUploading}
                  onClick={() => onUseSample(sample.path, sample.name)}
                  className="flex w-full items-center gap-3 rounded-xl border border-[#B8A795]/60 bg-[#F8F5EF] p-2.5 text-left transition-colors hover:border-[#5E4732] hover:bg-[#F1E9DC] disabled:opacity-50"
                >
                  <img
                    src={sample.path}
                    alt=""
                    className="h-11 w-14 rounded-md object-cover border border-[#B8A795]/50"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-label text-xs font-semibold text-[#32291A]">
                      {sample.name}
                    </p>
                    <p className="text-[11px] text-[#8D7662]">{sample.tag}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

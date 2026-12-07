import type {
  AlbumItem,
  BoundaryDetectionResult,
  MemoryItem,
  PhotoUploadResponse,
  ProcessingSettings,
  ProcessPhotoResponse,
  ScanFrameAnalysis,
} from '../types/revive';

const API_BASE = import.meta.env.VITE_API_BASE_URL
  ? import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')
  : '';

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:')) {
    return path;
  }
  return `${API_BASE}${path}`;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.detail) detail = String(json.detail);
    } catch {
      // keep default message
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function uploadPhotographWithProgress(
  file: File | Blob,
  filename: string,
  onProgress?: (pct: number) => void,
): Promise<PhotoUploadResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', resolveApiUrl('/api/photo/upload'));

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 85));
      }
    };

    xhr.onload = () => {
      if (onProgress) onProgress(100);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as PhotoUploadResponse);
        } catch {
          reject(new Error('Invalid server response during upload.'));
        }
      } else {
        try {
          const parsed = JSON.parse(xhr.responseText);
          reject(new Error(parsed.detail || `Upload failed (${xhr.status})`));
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      }
    };

    xhr.onerror = () => reject(new Error('Could not reach the REVIVE processing server. Ensure the backend is running.'));

    const form = new FormData();
    form.append('file', file, filename);
    xhr.send(form);
  });
}

export async function processPhotograph(
  photoId: string,
  settings: ProcessingSettings,
): Promise<ProcessPhotoResponse> {
  const res = await fetch(resolveApiUrl('/api/photo/process'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ photo_id: photoId, settings }),
  });
  return handleResponse<ProcessPhotoResponse>(res);
}

export async function analyzeScanFrame(blob: Blob): Promise<ScanFrameAnalysis> {
  const form = new FormData();
  form.append('file', blob, 'frame.jpg');
  const res = await fetch(resolveApiUrl('/api/scan/analyze'), {
    method: 'POST',
    body: form,
  });
  return handleResponse<ScanFrameAnalysis>(res);
}

export async function detectBoundaries(blob: Blob): Promise<BoundaryDetectionResult> {
  const form = new FormData();
  form.append('file', blob, 'capture.jpg');
  const res = await fetch(resolveApiUrl('/api/scan/detect-boundaries'), {
    method: 'POST',
    body: form,
  });
  return handleResponse<BoundaryDetectionResult>(res);
}

export async function fetchAlbums(): Promise<AlbumItem[]> {
  const res = await fetch(resolveApiUrl('/api/albums'));
  return handleResponse<AlbumItem[]>(res);
}

export async function createAlbum(name: string, description = ''): Promise<AlbumItem> {
  const res = await fetch(resolveApiUrl('/api/albums'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  });
  return handleResponse<AlbumItem>(res);
}

export async function renameAlbum(id: string, name: string): Promise<AlbumItem> {
  const res = await fetch(resolveApiUrl(`/api/albums/${id}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  return handleResponse<AlbumItem>(res);
}

export async function deleteAlbum(id: string): Promise<void> {
  const res = await fetch(resolveApiUrl(`/api/albums/${id}`), { method: 'DELETE' });
  await handleResponse(res);
}

export async function fetchMemories(albumId?: string, q?: string): Promise<MemoryItem[]> {
  const params = new URLSearchParams();
  if (albumId) params.set('album_id', albumId);
  if (q) params.set('q', q);
  const qs = params.toString();
  const res = await fetch(resolveApiUrl(`/api/memories${qs ? `?${qs}` : ''}`));
  return handleResponse<MemoryItem[]>(res);
}

export async function saveMemoryToArchive(payload: {
  photo_id: string;
  title: string;
  caption?: string;
  date_label?: string;
  occasion?: string;
  album_id?: string | null;
}): Promise<MemoryItem> {
  const res = await fetch(resolveApiUrl('/api/memories'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<MemoryItem>(res);
}

export async function updateMemoryItem(
  id: string,
  payload: Partial<Pick<MemoryItem, 'title' | 'caption' | 'date_label' | 'occasion' | 'album_id'>>,
): Promise<MemoryItem> {
  const res = await fetch(resolveApiUrl(`/api/memories/${id}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<MemoryItem>(res);
}

export async function deleteMemoryItem(id: string): Promise<void> {
  const res = await fetch(resolveApiUrl(`/api/memories/${id}`), { method: 'DELETE' });
  await handleResponse(res);
}

export async function fetchExportMetadata(
  photoId: string,
  format: 'jpeg' | 'png',
  quality: number,
  variant: 'processed' | 'original' = 'processed',
): Promise<{ blob: Blob; filename: string; width: number; height: number; sizeBytes: number }> {
  const url = resolveApiUrl(
    `/api/photo/${photoId}/export?format=${format}&quality=${quality}&variant=${variant}`,
  );
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not prepare export file.');
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  return {
    blob,
    filename: match ? match[1] : `revive_${photoId}.${format === 'jpeg' ? 'jpg' : 'png'}`,
    width: Number(res.headers.get('X-Image-Width') || 0),
    height: Number(res.headers.get('X-Image-Height') || 0),
    sizeBytes: Number(res.headers.get('X-File-Size-Bytes') || blob.size),
  };
}

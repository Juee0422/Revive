import React, { createContext, useContext, useState } from 'react';
import type {
  PhotoUploadResponse,
  ProcessingSettings,
  ProcessPhotoResponse,
} from '../types/revive';

export interface ActiveSessionPhoto {
  upload: PhotoUploadResponse;
  latestProcess: ProcessPhotoResponse | null;
  settings: ProcessingSettings;
  versionStamp: number;
}

interface StudioContextValue {
  sessions: ActiveSessionPhoto[];
  activePhotoId: string | null;
  activeSession: ActiveSessionPhoto | null;
  addUploadedPhotos: (uploads: PhotoUploadResponse[]) => void;
  setActivePhotoId: (id: string | null) => void;
  updateSessionResult: (
    photoId: string,
    settings: ProcessingSettings,
    result: ProcessPhotoResponse,
  ) => void;
}

const StudioContext = createContext<StudioContextValue | undefined>(undefined);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sessions, setSessions] = useState<ActiveSessionPhoto[]>([]);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);

  const addUploadedPhotos = (uploads: PhotoUploadResponse[]) => {
    if (uploads.length === 0) return;
    setSessions((prev) => {
      const next = [...prev];
      for (const up of uploads) {
        if (!next.some((s) => s.upload.photo_id === up.photo_id)) {
          next.unshift({
            upload: up,
            latestProcess: null,
            settings: up.default_settings,
            versionStamp: Date.now(),
          });
        }
      }
      return next;
    });
    setActivePhotoId(uploads[0].photo_id);
  };

  const updateSessionResult = (
    photoId: string,
    settings: ProcessingSettings,
    result: ProcessPhotoResponse,
  ) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.upload.photo_id === photoId
          ? {
              ...s,
              settings,
              latestProcess: result,
              versionStamp: Date.now(),
            }
          : s,
      ),
    );
  };

  const activeSession =
    sessions.find((s) => s.upload.photo_id === activePhotoId) ?? sessions[0] ?? null;

  return (
    <StudioContext.Provider
      value={{
        sessions,
        activePhotoId: activeSession?.upload.photo_id ?? null,
        activeSession,
        addUploadedPhotos,
        setActivePhotoId,
        updateSessionResult,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}

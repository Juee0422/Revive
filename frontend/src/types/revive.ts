export interface CornerPoint {
  x: number;
  y: number;
}

export interface BoundaryDetectionResult {
  detected: boolean;
  confidence: number;
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
  photo_area_ratio: number;
  tilt_degrees: number;
  edges_clipped: boolean;
  messages: string[];
}

export interface FaceRegionInfo {
  x: number;
  y: number;
  width: number;
  height: number;
  sharpness: number;
  is_low_detail: boolean;
}

export type EnhancementMode = 'faithful' | 'gentle' | 'advanced';

export interface ProcessingSettings {
  mode: EnhancementMode;
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint] | null;
  apply_perspective_correction: boolean;
  glare_reduction: number;
  clarity: number;
  denoising: number;
  sharpening: number;
  illumination_correction: number;
  color_preservation: boolean;
  upscale_2x: boolean;
}

export interface PhotoAnalysisReport {
  width: number;
  height: number;
  megapixels: number;
  aspect_ratio: string;
  is_low_resolution: boolean;
  is_monochrome: boolean;
  sharpness_score: number;
  blur_type: 'sharp' | 'natural_soft' | 'defocus_blur' | 'motion_blur';
  noise_level: 'low' | 'moderate' | 'high';
  estimated_film_grain: boolean;
  exposure_status: 'balanced' | 'underexposed' | 'overexposed' | 'uneven_illumination';
  mean_brightness: number;
  highlight_clipping_pct: number;
  shadow_clipping_pct: number;
  color_cast_warmth: number;
  glare_severity: 'none' | 'low' | 'moderate' | 'severe';
  glare_area_pct: number;
  unrecoverable_glare_pct: number;
  boundary_detection: BoundaryDetectionResult;
  faces_detected: number;
  face_regions: FaceRegionInfo[];
  face_detail_warning: string | null;
  recommended_mode: EnhancementMode;
  recommended_actions: string[];
  guidance_messages: string[];
}

export interface ScanFrameAnalysis {
  status: 'adjusting' | 'detecting' | 'almost_ready' | 'ready_to_capture';
  guidance: string;
  boundary_detected: boolean;
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint] | null;
  photo_area_ratio: number;
  tilt_degrees: number;
  brightness: number;
  glare_detected: boolean;
  is_blurry: boolean;
  edges_clipped: boolean;
}

export interface QualityAuditResult {
  ssim: number;
  psnr_db: number;
  mean_delta_e: number;
  face_mean_delta_e: number | null;
  face_ssim: number | null;
  aspect_ratio_preserved: boolean;
  edge_preservation_ratio: number;
  highlight_clipping_delta_pct: number;
  shadow_clipping_delta_pct: number;
  warnings: string[];
  safeguard_passed: boolean;
}

export interface ProcessingHistoryEntry {
  step: string;
  label: string;
  applied: boolean;
  detail: string;
}

export type GlareOutcome =
  | 'Not needed'
  | 'Successfully reduced'
  | 'Partially reduced'
  | 'Cannot be reliably recovered'
  | 'Skipped by user';

export interface PreservationReport {
  boundaries_status: string;
  perspective_status: string;
  glare_status: GlareOutcome;
  noise_status: string;
  color_appearance: string;
  facial_modifications: string;
  composition_status: string;
  generative_reconstruction: string;
  original_source_status: string;
  upscaling_note: string | null;
}

export interface PhotoUploadResponse {
  photo_id: string;
  filename: string;
  original_url: string;
  preview_url: string;
  analysis: PhotoAnalysisReport;
  default_settings: ProcessingSettings;
}

export interface ProcessPhotoResponse {
  photo_id: string;
  processed_url: string;
  baseline_url: string;
  original_url: string;
  original_dimensions: [number, number];
  processed_dimensions: [number, number];
  processed_file_size_bytes: number;
  settings_used: ProcessingSettings;
  glare_outcome: GlareOutcome;
  audit: QualityAuditResult;
  history: ProcessingHistoryEntry[];
  preservation_report: PreservationReport;
  face_warning: string | null;
}

export interface AlbumItem {
  id: string;
  name: string;
  description: string;
  created_at: string;
  photo_count: number;
}

export interface MemoryItem {
  id: string;
  photo_id: string;
  title: string;
  caption: string;
  date_label: string;
  occasion: string;
  album_id: string | null;
  album_name: string | null;
  original_url: string;
  processed_url: string;
  width: number;
  height: number;
  created_at: string;
}

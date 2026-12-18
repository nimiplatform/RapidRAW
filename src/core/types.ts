export type Locale = 'en' | 'zh';

export interface ToneCurvePoints {
  /** Black-point lift / crush (-50 to +50) */
  readonly black: number;
  /** Midtone gamma lift / deepen (-50 to +50) */
  readonly mid: number;
  /** Highlight / white-point rolloff or push (-50 to +50) */
  readonly white: number;
}

export interface DevelopAdjustments {
  /** Exposure in EV stops (-3.0 to +3.0) */
  readonly exposure: number;
  /** Global tonal contrast (-100 to +100) */
  readonly contrast: number;
  /** Highlight recovery / push (-100 to +100) */
  readonly highlights: number;
  /** Shadow lift / crush (-100 to +100) */
  readonly shadows: number;
  /** White balance color temperature in Kelvin (2500 to 10000, neutral 5500) */
  readonly temperature: number;
  /** Green-to-magenta white balance tint (-100 to +100) */
  readonly tint: number;
  /** Adaptive chroma vibrance (-100 to +100) */
  readonly vibrance: number;
  /** Uniform chroma saturation (-100 to +100) */
  readonly saturation: number;
  /** Local micro-contrast / sharpen clarity (-100 to +100) */
  readonly clarity: number;
  /** 35mm organic film grain (0 to 100) */
  readonly grain: number;
  /** Radial lens vignette (-100 darken to +100 brighten) */
  readonly vignette: number;
  /** 3-point parametric tone curve */
  readonly toneCurve: ToneCurvePoints;
}

export interface PixelBuffer {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export interface HistogramData {
  readonly bins: number;
  readonly r: readonly number[];
  readonly g: readonly number[];
  readonly b: readonly number[];
  readonly luma: readonly number[];
  readonly rawR: readonly number[];
  readonly rawG: readonly number[];
  readonly rawB: readonly number[];
  readonly rawLuma: readonly number[];
  readonly clippedShadowsPct: number;
  readonly clippedHighlightsPct: number;
  readonly meanLumaPct: number;
}

export interface PhotoExif {
  readonly camera: string;
  readonly lens: string;
  readonly focalLength: string;
  readonly aperture: string;
  readonly shutterSpeed: string;
  readonly iso: number;
  readonly bitDepth: string;
  readonly colorSpace: string;
  readonly capturedAt: string;
  readonly location: string;
}

export interface PhotoHistoryEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly label: string;
  readonly adjustments: DevelopAdjustments;
}

export interface VirtualCopy {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly adjustments: DevelopAdjustments;
}

export type PhotoSourceKind =
  | 'synthetic-alpine'
  | 'synthetic-tokyo'
  | 'synthetic-fjord'
  | 'synthetic-ceramic'
  | 'uploaded';

export interface PhotoItem {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly filename: string;
  readonly sourceKind: PhotoSourceKind;
  readonly uploadedDataUrl?: string;
  readonly width: number;
  readonly height: number;
  readonly exif: PhotoExif;
  readonly adjustments: DevelopAdjustments;
  readonly activePresetId: string | null;
  readonly history: readonly PhotoHistoryEntry[];
  readonly virtualCopies: readonly VirtualCopy[];
  readonly activeCopyId: string | null;
  readonly rating: number;
  readonly flagged: boolean;
}

export type PresetCategory = 'Film' | 'Editorial' | 'Monochrome' | 'AI Look' | 'Custom';

export interface DevelopPreset {
  readonly id: string;
  readonly name: string;
  readonly category: PresetCategory;
  readonly description: string;
  readonly builtIn: boolean;
  readonly adjustments: DevelopAdjustments;
  readonly notes?: readonly string[];
  readonly createdAt: string;
}

export interface RapidRawWorkspaceState {
  readonly version: 1;
  readonly photos: readonly PhotoItem[];
  readonly activePhotoId: string;
  readonly presets: readonly DevelopPreset[];
  readonly locale: Locale;
}

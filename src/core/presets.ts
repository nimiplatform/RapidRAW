import { clampAdjustments, DEFAULT_ADJUSTMENTS } from './develop';
import type { DevelopAdjustments, DevelopPreset, PresetCategory } from './types';

export const BUILTIN_PRESETS: readonly DevelopPreset[] = Object.freeze([
  {
    id: 'preset-portra-400',
    name: 'Portra 400 Warm',
    category: 'Film',
    description:
      'Golden daylight color negative with silky lifted shadows, gentle peach warmth, and delicate 35mm film grain.',
    builtIn: true,
    createdAt: '2026-01-10T09:00:00.000Z',
    adjustments: clampAdjustments({
      exposure: 0.15,
      contrast: -6,
      highlights: -26,
      shadows: 28,
      temperature: 6250,
      tint: 6,
      vibrance: 14,
      saturation: -6,
      clarity: -4,
      grain: 22,
      vignette: -14,
      toneCurve: { black: 10, mid: 6, white: -8 },
    }),
    notes: [
      'Protects highlight roll-off while warming skin and sunlit stone.',
      'Soft shadow lift mimics overexposed 120/35mm Portra latitude.',
    ],
  },
  {
    id: 'preset-velvia-vivid',
    name: 'Velvia Vivid',
    category: 'Film',
    description:
      'High-saturation slide film look with deep crisp shadows, punchy local clarity, and electric landscape hues.',
    builtIn: true,
    createdAt: '2026-01-10T09:01:00.000Z',
    adjustments: clampAdjustments({
      exposure: -0.05,
      contrast: 24,
      highlights: -14,
      shadows: -12,
      temperature: 5650,
      tint: 8,
      vibrance: 36,
      saturation: 22,
      clarity: 26,
      grain: 8,
      vignette: -22,
      toneCurve: { black: -8, mid: 2, white: 8 },
    }),
    notes: [
      'Deepens shadow anchor for slide-film punch without losing cobalt skies.',
    ],
  },
  {
    id: 'preset-ilford-hp5',
    name: 'Ilford HP5 B&W',
    category: 'Monochrome',
    description:
      'Classic 400 ISO silver-gelatin monochrome with expressive midtone bite, sculpted contrast, and tactile grain.',
    builtIn: true,
    createdAt: '2026-01-10T09:02:00.000Z',
    adjustments: clampAdjustments({
      exposure: 0.1,
      contrast: 30,
      highlights: -18,
      shadows: 12,
      temperature: 5500,
      tint: 0,
      vibrance: 0,
      saturation: -100,
      clarity: 32,
      grain: 42,
      vignette: -26,
      toneCurve: { black: 8, mid: -4, white: 10 },
    }),
    notes: [
      'Zero chroma with strong micro-contrast for gritty street and alpine monochrome.',
    ],
  },
  {
    id: 'preset-cinestill-800t',
    name: 'CineStill 800T',
    category: 'Film',
    description:
      'Tungsten-balanced cinema stock with cool cyan-blue shadows, subtle magenta halation tint, and luminous night highlights.',
    builtIn: true,
    createdAt: '2026-01-10T09:03:00.000Z',
    adjustments: clampAdjustments({
      exposure: 0.1,
      contrast: 16,
      highlights: 14,
      shadows: 24,
      temperature: 4100,
      tint: 14,
      vibrance: 22,
      saturation: 8,
      clarity: 10,
      grain: 34,
      vignette: -28,
      toneCurve: { black: 14, mid: -4, white: 6 },
    }),
    notes: [
      'Tuned for neon rain, nocturnal architecture, and mixed tungsten/sodium lighting.',
    ],
  },
  {
    id: 'preset-matte-editorial',
    name: 'Matte Editorial',
    category: 'Editorial',
    description:
      'Restrained magazine grade with lifted matte blacks, desaturated foliage, gentle highlight rolloff, and soft micro-contrast.',
    builtIn: true,
    createdAt: '2026-01-10T09:04:00.000Z',
    adjustments: clampAdjustments({
      exposure: 0.05,
      contrast: -12,
      highlights: -32,
      shadows: 22,
      temperature: 5850,
      tint: -4,
      vibrance: -10,
      saturation: -22,
      clarity: -10,
      grain: 16,
      vignette: -12,
      toneCurve: { black: 22, mid: 4, white: -14 },
    }),
    notes: [
      'Lifted matte toe paired with compressed whites creates tactile editorial print warmth.',
    ],
  },
]);

function escapeXml(value: string): string {
  return value
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
    .replace(/'/gu, '&apos;');
}

function unescapeXml(value: string): string {
  return value
    .replace(/&quot;/gu, '"')
    .replace(/&apos;/gu, "'")
    .replace(/&lt;/gu, '<')
    .replace(/&gt;/gu, '>')
    .replace(/&amp;/gu, '&');
}

function formatSigned(n: number, decimals = 0): string {
  const fixed = decimals > 0 ? n.toFixed(decimals) : String(Math.round(n));
  return n > 0 ? `+${fixed}` : fixed;
}

/**
 * Exports a single RapidRAW preset into an Adobe Camera Raw / Lightroom-compatible `.xmp` sidecar string.
 */
export function exportPresetToXmp(preset: DevelopPreset): string {
  const a = clampAdjustments(preset.adjustments);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="RapidRAW Nimi Darkroom 0.1.0">',
    '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '    <rdf:Description rdf:about=""',
    '      xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"',
    '      xmlns:rapidraw="https://rapidraw.nimi.app/ns/1.0/"',
    '      crs:PresetType="Normal"',
    `      crs:Cluster="${escapeXml(preset.category)}"`,
    `      crs:Exposure2012="${formatSigned(a.exposure, 2)}"`,
    `      crs:Contrast2012="${formatSigned(a.contrast)}"`,
    `      crs:Highlights2012="${formatSigned(a.highlights)}"`,
    `      crs:Shadows2012="${formatSigned(a.shadows)}"`,
    `      crs:Temperature="${Math.round(a.temperature)}"`,
    `      crs:Tint="${formatSigned(a.tint)}"`,
    `      crs:Vibrance="${formatSigned(a.vibrance)}"`,
    `      crs:Saturation="${formatSigned(a.saturation)}"`,
    `      crs:Clarity2012="${formatSigned(a.clarity)}"`,
    `      crs:GrainAmount="${Math.round(a.grain)}"`,
    `      crs:PostCropVignetteAmount="${formatSigned(a.vignette)}"`,
    `      rapidraw:PresetName="${escapeXml(preset.name)}"`,
    `      rapidraw:Description="${escapeXml(preset.description)}"`,
    `      rapidraw:ToneCurveBlack="${formatSigned(a.toneCurve.black)}"`,
    `      rapidraw:ToneCurveMid="${formatSigned(a.toneCurve.mid)}"`,
    `      rapidraw:ToneCurveWhite="${formatSigned(a.toneCurve.white)}"`,
    '    >',
    '      <crs:Name>',
    '        <rdf:Alt>',
    `          <rdf:li xml:lang="x-default">${escapeXml(preset.name)}</rdf:li>`,
    '        </rdf:Alt>',
    '      </crs:Name>',
    '    </rdf:Description>',
    '  </rdf:RDF>',
    '</x:xmpmeta>',
    '',
  ].join('\n');
}

function readXmlAttr(xml: string, attrName: string): string | null {
  const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const match = new RegExp(`${escaped}\\s*=\\s*"([^"]*)"`, 'u').exec(xml);
  return match && match[1] !== undefined ? unescapeXml(match[1]) : null;
}

function readXmlNumericAttr(xml: string, attrName: string): number | undefined {
  const raw = readXmlAttr(xml, attrName);
  if (raw === null) return undefined;
  const num = Number.parseFloat(raw);
  return Number.isFinite(num) ? num : undefined;
}

function normalizeCategory(raw: unknown): PresetCategory {
  if (
    raw === 'Film' ||
    raw === 'Editorial' ||
    raw === 'Monochrome' ||
    raw === 'AI Look' ||
    raw === 'Custom'
  ) {
    return raw;
  }
  return 'Custom';
}

/**
 * Parses an Adobe Camera Raw / Lightroom / RapidRAW `.xmp` preset string into a validated `DevelopPreset`.
 */
export function parsePresetFromXmp(xml: string, fallbackName = 'Imported XMP Look'): DevelopPreset {
  const trimmed = xml.trim();
  if (!trimmed.includes('<rdf:Description') && !trimmed.includes('crs:')) {
    throw new Error('Invalid XMP preset: missing Camera Raw settings description.');
  }

  const nameTagMatch = /<crs:Name>[\s\S]*?<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>[\s\S]*?<\/crs:Name>/u.exec(
    trimmed,
  );
  const nameFromAttr = readXmlAttr(trimmed, 'rapidraw:PresetName');
  const rawName = (nameFromAttr ?? (nameTagMatch?.[1] ? unescapeXml(nameTagMatch[1]) : '')).trim();
  const name = rawName.slice(0, 64) || fallbackName;
  const description =
    readXmlAttr(trimmed, 'rapidraw:Description')?.trim().slice(0, 240) ||
    'Imported Adobe Camera Raw (.xmp) develop preset.';
  const category = normalizeCategory(readXmlAttr(trimmed, 'crs:Cluster'));

  const adjustments = clampAdjustments({
    exposure: readXmlNumericAttr(trimmed, 'crs:Exposure2012') ?? DEFAULT_ADJUSTMENTS.exposure,
    contrast: readXmlNumericAttr(trimmed, 'crs:Contrast2012') ?? DEFAULT_ADJUSTMENTS.contrast,
    highlights: readXmlNumericAttr(trimmed, 'crs:Highlights2012') ?? DEFAULT_ADJUSTMENTS.highlights,
    shadows: readXmlNumericAttr(trimmed, 'crs:Shadows2012') ?? DEFAULT_ADJUSTMENTS.shadows,
    temperature: readXmlNumericAttr(trimmed, 'crs:Temperature') ?? DEFAULT_ADJUSTMENTS.temperature,
    tint: readXmlNumericAttr(trimmed, 'crs:Tint') ?? DEFAULT_ADJUSTMENTS.tint,
    vibrance: readXmlNumericAttr(trimmed, 'crs:Vibrance') ?? DEFAULT_ADJUSTMENTS.vibrance,
    saturation: readXmlNumericAttr(trimmed, 'crs:Saturation') ?? DEFAULT_ADJUSTMENTS.saturation,
    clarity: readXmlNumericAttr(trimmed, 'crs:Clarity2012') ?? DEFAULT_ADJUSTMENTS.clarity,
    grain: readXmlNumericAttr(trimmed, 'crs:GrainAmount') ?? DEFAULT_ADJUSTMENTS.grain,
    vignette:
      readXmlNumericAttr(trimmed, 'crs:PostCropVignetteAmount') ?? DEFAULT_ADJUSTMENTS.vignette,
    toneCurve: {
      black: readXmlNumericAttr(trimmed, 'rapidraw:ToneCurveBlack') ?? 0,
      mid: readXmlNumericAttr(trimmed, 'rapidraw:ToneCurveMid') ?? 0,
      white: readXmlNumericAttr(trimmed, 'rapidraw:ToneCurveWhite') ?? 0,
    },
  });

  return {
    id: `preset-xmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    category,
    description,
    builtIn: false,
    adjustments,
    createdAt: new Date().toISOString(),
  };
}

export interface PresetJsonBundle {
  readonly schema: 'rapidraw.presets.v1';
  readonly exportedAt: string;
  readonly presets: readonly {
    readonly name: string;
    readonly category: PresetCategory;
    readonly description: string;
    readonly adjustments: DevelopAdjustments;
    readonly notes?: readonly string[];
  }[];
}

export function exportPresetsToJson(presets: readonly DevelopPreset[]): string {
  const bundle: PresetJsonBundle = {
    schema: 'rapidraw.presets.v1',
    exportedAt: new Date().toISOString(),
    presets: presets.map((p) => ({
      name: p.name,
      category: p.category,
      description: p.description,
      adjustments: clampAdjustments(p.adjustments),
      ...(p.notes && p.notes.length > 0 ? { notes: [...p.notes] } : {}),
    })),
  };
  return JSON.stringify(bundle, null, 2);
}

export function parsePresetsFromJson(rawJson: string): readonly DevelopPreset[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON preset file.');
  }

  const items: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { presets?: unknown }).presets)
      ? ((parsed as { presets: unknown[] }).presets)
      : parsed && typeof parsed === 'object' && 'adjustments' in parsed
        ? [parsed]
        : [];

  if (items.length === 0) {
    throw new Error('No presets found in JSON payload.');
  }

  const now = Date.now();
  const imported: DevelopPreset[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const rawName = typeof rec.name === 'string' ? rec.name.trim() : '';
    const name = rawName.slice(0, 64) || `Imported Look ${i + 1}`;
    const description =
      typeof rec.description === 'string' && rec.description.trim()
        ? rec.description.trim().slice(0, 240)
        : 'Imported JSON develop preset.';
    const category = normalizeCategory(rec.category);
    const adjRaw =
      rec.adjustments && typeof rec.adjustments === 'object' && !Array.isArray(rec.adjustments)
        ? (rec.adjustments as Partial<DevelopAdjustments>)
        : undefined;
    const notes = Array.isArray(rec.notes)
      ? rec.notes
          .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
          .map((n) => n.trim().slice(0, 200))
          .slice(0, 6)
      : undefined;

    imported.push({
      id: `preset-json-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      category,
      description,
      builtIn: false,
      adjustments: clampAdjustments(adjRaw),
      ...(notes && notes.length > 0 ? { notes } : {}),
      createdAt: new Date(now + i).toISOString(),
    });
  }

  if (imported.length === 0) {
    throw new Error('No valid preset objects found in JSON payload.');
  }

  return imported;
}

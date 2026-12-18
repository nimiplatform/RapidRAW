import { describe, expect, it } from 'vitest';
import {
  BUILTIN_PRESETS,
  exportPresetsToJson,
  exportPresetToXmp,
  parsePresetFromXmp,
  parsePresetsFromJson,
} from './presets';

describe('Curated Film Presets and XMP / JSON Preset Interchange', () => {
  it('provides all 5 curated film and editorial presets with distinct grades', () => {
    const names = BUILTIN_PRESETS.map((p) => p.name);
    expect(names).toEqual([
      'Portra 400 Warm',
      'Velvia Vivid',
      'Ilford HP5 B&W',
      'CineStill 800T',
      'Matte Editorial',
    ]);
    const hp5 = BUILTIN_PRESETS.find((p) => p.name === 'Ilford HP5 B&W')!;
    expect(hp5.adjustments.saturation).toBe(-100);
  });

  it('round-trips a preset cleanly through Adobe Camera Raw .xmp XML format', () => {
    const portra = BUILTIN_PRESETS[0]!;
    const xmp = exportPresetToXmp(portra);

    expect(xmp).toContain('xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"');
    expect(xmp).toContain('crs:Exposure2012="+0.15"');
    expect(xmp).toContain('crs:Temperature="6250"');
    expect(xmp).toContain('rapidraw:ToneCurveBlack="+10"');

    const parsed = parsePresetFromXmp(xmp);
    expect(parsed.name).toBe('Portra 400 Warm');
    expect(parsed.category).toBe('Film');
    expect(parsed.builtIn).toBe(false);
    expect(parsed.adjustments).toEqual(portra.adjustments);
  });

  it('rejects malformed XMP payloads cleanly', () => {
    expect(() => parsePresetFromXmp('<html>not xmp</html>')).toThrow(/Invalid XMP/u);
  });

  it('exports and re-imports preset packs in JSON format with strict clamping', () => {
    const json = exportPresetsToJson(BUILTIN_PRESETS);
    const imported = parsePresetsFromJson(json);
    expect(imported).toHaveLength(BUILTIN_PRESETS.length);
    expect(imported[3]!.name).toBe('CineStill 800T');
    expect(imported[3]!.adjustments.temperature).toBe(4100);

    // Single preset object with extreme out-of-range values gets safely clamped
    const clampedList = parsePresetsFromJson(
      JSON.stringify({
        name: 'Extreme Test',
        adjustments: { exposure: 9, temperature: 50000, grain: 250 },
      }),
    );
    expect(clampedList).toHaveLength(1);
    expect(clampedList[0]!.adjustments.exposure).toBe(3);
    expect(clampedList[0]!.adjustments.temperature).toBe(10000);
    expect(clampedList[0]!.adjustments.grain).toBe(100);

    expect(() => parsePresetsFromJson('{bad json')).toThrow(/Invalid JSON/u);
  });
});

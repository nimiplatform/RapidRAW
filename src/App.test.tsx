import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { NimiLocalAppTextTurnInput } from '@nimiplatform/sdk/app';
import { App } from './App';
import { createSeedWorkspace } from './core/storage';
import { COLORIST_MAX_TOKENS, DARKROOM_COLORIST_SLOT_ID } from './nimi/colorist';
import type { NimiShellElement, RequireRuntimeFn } from './nimi/runtime';

function createMockShell(): NimiShellElement {
  const target = new EventTarget();
  return Object.assign(target, {
    scope: null,
  }) as unknown as NimiShellElement;
}

describe('RapidRAW Darkroom UI, AI Colorist Apply Flow & Transient Disconnect Retention', () => {
  it('renders local-first darkroom workstation with zero login wall, zero permanent model pill, and all required testids', () => {
    const workspace = createSeedWorkspace();
    const mockRequire = vi.fn() as unknown as RequireRuntimeFn;
    const mockShell = createMockShell();

    const { container } = render(
      <App
        initialWorkspace={workspace}
        requireRuntimeFn={mockRequire}
        shell={mockShell}
      />,
    );

    // Zero startup runtime prompts
    expect(mockRequire).not.toHaveBeenCalled();

    // Required top-level hooks
    expect(screen.getByTestId('raw-viewport-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('raw-histogram-svg')).toBeInTheDocument();
    expect(screen.getByTestId('raw-preset-count')).toHaveTextContent('5');
    expect(screen.getByTestId('raw-open-ai-btn')).toBeInTheDocument();

    // Zero intrusive permanent <nimi-model-pill> outside the on-demand drawer
    expect(screen.queryByTestId('raw-ai-drawer')).not.toBeInTheDocument();
    expect(container.querySelector('nimi-model-pill')).toBeNull();

    // All 4 synthetic HDR sample scenes visible on the filmstrip
    expect(screen.getByRole('button', { name: /Alpine Golden Hour/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tokyo Rain Neon/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nordic Fjord Fog/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Warm Ceramic Portrait/i })).toBeInTheDocument();

    // Switch scene & apply curated film preset locally without Nimi login
    fireEvent.click(screen.getByRole('button', { name: /Tokyo Rain Neon/i }));
    expect(screen.getByText('DSCF8812_Shinjuku_Rain.RAF')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /CineStill 800T/i }));
    expect(screen.getByLabelText('Temperature')).toHaveValue('4100');

    // Bilingual 中文 / EN toggle
    fireEvent.click(screen.getByRole('button', { name: '中文' }));
    expect(screen.getByText('RGB 直方图')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('RGB Histogram')).toBeInTheDocument();
  });

  it('runs AI Darkroom Colorist, applies generated look to live canvas/sliders, increments preset count (5 -> 6), and retains edits on transient disconnect', async () => {
    const workspace = createSeedWorkspace();
    const mockShell = createMockShell();
    let capturedInput: NimiLocalAppTextTurnInput | null = null;

    const mockRequire: RequireRuntimeFn = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: new AbortController().signal,
        client: {
          ai: {
            text: {
              streamTurn: async (input: NimiLocalAppTextTurnInput) => {
                capturedInput = input;
                async function* gen() {
                  yield {
                    type: 'delta',
                    text: JSON.stringify({
                      presetName: 'Nordic Twilight 35mm',
                      description:
                        'Moody twilight look with lifted teal shadows, warm amber highlights, and organic 35mm grain.',
                      adjustments: {
                        exposure: 0.25,
                        contrast: 15,
                        highlights: -24,
                        shadows: 34,
                        temperature: 4650,
                        tint: -8,
                        vibrance: 18,
                        saturation: -6,
                        clarity: 12,
                        vignette: -22,
                        grain: 26,
                      },
                      notes: [
                        'Cools shadow basin toward slate teal while preserving golden rim light.',
                      ],
                    }),
                  };
                  yield { type: 'completed' };
                }
                return Object.assign(gen(), { cancel: async () => undefined });
              },
            },
          },
        },
      },
    })) as unknown as RequireRuntimeFn;

    const { container } = render(
      <App
        initialWorkspace={workspace}
        requireRuntimeFn={mockRequire}
        shell={mockShell}
      />,
    );

    // Open on-demand AI Darkroom Colorist Drawer
    fireEvent.click(screen.getByTestId('raw-open-ai-btn'));
    expect(screen.getByTestId('raw-ai-drawer')).toBeInTheDocument();

    // `<nimi-model-pill slot-id="darkroom_colorist">` mounted ONLY inside the drawer
    const pill = container.querySelector('nimi-model-pill');
    expect(pill).not.toBeNull();
    expect(pill?.getAttribute('slot-id')).toBe(DARKROOM_COLORIST_SLOT_ID);

    // Submitting empty brief shows raw-ai-error without invoking runtime
    fireEvent.click(screen.getByTestId('raw-ai-generate-btn'));
    expect(screen.getByTestId('raw-ai-error')).toBeInTheDocument();
    expect(mockRequire).not.toHaveBeenCalled();

    // Populate sample brief & generate look
    fireEvent.click(screen.getByTestId('raw-ai-sample-btn'));
    expect((screen.getByTestId('raw-ai-input') as HTMLTextAreaElement).value).toContain(
      'Nordic twilight',
    );

    fireEvent.click(screen.getByTestId('raw-ai-generate-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('raw-ai-apply-btn')).toBeInTheDocument();
    });

    expect(capturedInput).not.toBeNull();
    expect(capturedInput!.selection).toEqual({ slotId: DARKROOM_COLORIST_SLOT_ID });
    expect(capturedInput!.maxTokens).toBe(COLORIST_MAX_TOKENS);

    // 1-click Apply Look & Save Preset updates live develop sliders and increments raw-preset-count
    const canvasEl = screen.getByTestId('raw-viewport-canvas') as HTMLCanvasElement & {
      __lastImageData?: ImageData;
    };
    const beforeSnapshot = canvasEl.__lastImageData
      ? Array.from(canvasEl.__lastImageData.data.slice(0, 16))
      : [];

    fireEvent.click(screen.getByTestId('raw-ai-apply-btn'));
    expect(screen.getByTestId('raw-preset-count')).toHaveTextContent('6');
    expect(screen.getByLabelText('Temperature')).toHaveValue('4650');
    expect(screen.getByLabelText('Film Grain')).toHaveValue('26');

    const afterSnapshot = canvasEl.__lastImageData
      ? Array.from(canvasEl.__lastImageData.data.slice(0, 16))
      : [];
    expect(afterSnapshot.length).toBe(16);
    expect(afterSnapshot).not.toEqual(beforeSnapshot);

    // Transient disconnect retains ALL local adjustments and custom presets intact
    act(() => {
      mockShell.dispatchEvent(
        new CustomEvent('nimi:scope-change', {
          detail: { scope: null, retained: true, reason: 'transient-disconnect' },
        }),
      );
    });

    expect(screen.getByTestId('raw-preset-count')).toHaveTextContent('6');
    expect(screen.getByLabelText('Temperature')).toHaveValue('4650');
    expect(screen.getByTestId('raw-viewport-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('raw-histogram-svg')).toBeInTheDocument();
  });

  it('supports split-compare toggle, saving custom presets, and virtual copies with EXIF card', () => {
    const workspace = createSeedWorkspace();
    const mockRequire = vi.fn() as unknown as RequireRuntimeFn;
    const mockShell = createMockShell();

    render(
      <App
        initialWorkspace={workspace}
        requireRuntimeFn={mockRequire}
        shell={mockShell}
      />,
    );

    // Toggle Before / After Split Compare
    const splitBtn = screen.getByRole('button', { name: /Split Compare/i });
    fireEvent.click(splitBtn);
    expect(screen.getByText('BEFORE')).toBeInTheDocument();
    expect(screen.getByText('AFTER')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /Before and after split divider/i })).toBeInTheDocument();

    // Save current look as custom preset -> count increments 5 -> 6
    const nameInput = screen.getByPlaceholderText('Preset name...');
    fireEvent.change(nameInput, { target: { value: 'Studio Neutral' } });
    fireEvent.submit(nameInput.closest('form')!);
    expect(screen.getByTestId('raw-preset-count')).toHaveTextContent('6');

    // Create virtual copy & verify EXIF metadata card
    fireEvent.click(screen.getByRole('button', { name: /Copies & EXIF/i }));
    expect(screen.getByText('Leica Q3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Create Virtual Copy/i }));
    expect(screen.getAllByText('Virtual Copy 1').length).toBeGreaterThanOrEqual(1);
  });
});

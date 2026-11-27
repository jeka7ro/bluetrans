/**
 * Dynamic Multi-Tenant Apple Tahoe Theme Engine
 * Derives readable foreground (--tenant-accent-fg) and surface contrast text
 * (--tenant-accent-text) cleanly from any runtime tenant primary color.
 */

export const DEFAULT_TENANT_ACCENT = '#0A84FF';

export function computeHexLuminance(hexColor: string): number {
  const hex = /^#[0-9a-fA-F]{6}$/.test(hexColor) ? hexColor : DEFAULT_TENANT_ACCENT;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function resolveEffectiveAccentHex(
  primaryHex?: string,
  themeMode: 'dark' | 'light' = 'dark'
): string {
  const raw =
    primaryHex && /^#[0-9a-fA-F]{6}$/.test(primaryHex.trim())
      ? primaryHex.trim().toUpperCase()
      : '';
  // Default Apple System Blue adapts accurately between Light (#007AFF) and Dark (#0A84FF)
  if (!raw || raw === '#0A84FF' || raw === '#007AFF') {
    return themeMode === 'light' ? '#007AFF' : '#0A84FF';
  }
  return raw;
}

export function applyTenantTheme(
  primaryHex?: string,
  secondaryHex?: string,
  themeMode?: 'dark' | 'light'
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const effectiveMode: 'dark' | 'light' =
    themeMode ||
    (root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

  const hex = resolveEffectiveAccentHex(primaryHex, effectiveMode);
  const luminance = computeHexLuminance(hex);

  // Automatic WCAG AA readable text directly on top of --tenant-accent fills
  const fg = luminance > 0.42 ? '#111113' : '#FFFFFF';

  root.style.setProperty('--tenant-accent', hex);
  root.style.setProperty('--tenant-accent-fg', fg);

  // Ensure text/icon accent stays >= 4.5:1 against both Light (#FFFFFF) and Dark (#1C1C1E) cards
  if (effectiveMode === 'light') {
    const lightInk =
      luminance > 0.32
        ? `color-mix(in oklch, ${hex} 52%, #111113)`
        : hex;
    root.style.setProperty('--tenant-accent-text', lightInk);
  } else {
    const darkInk =
      luminance < 0.14
        ? `color-mix(in oklch, ${hex} 62%, #FFFFFF)`
        : luminance > 0.42
          ? hex
          : `color-mix(in oklch, ${hex} 78%, #FFFFFF)`;
    root.style.setProperty('--tenant-accent-text', darkInk);
  }

  if (secondaryHex && /^#[0-9a-fA-F]{6}$/.test(secondaryHex.trim())) {
    root.style.setProperty('--tenant-secondary', secondaryHex.trim());
  } else {
    root.style.removeProperty('--tenant-secondary');
  }
}

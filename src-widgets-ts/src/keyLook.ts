import { m3ColorExplicit } from './MaterialDesignButtons';
import { legacyAccent, legacyInk, legacySurface, numberValue as n, textValue as s } from './widgetUtils';

export interface KeyLook { background: string; key: string; text: string; special: string; enter: string; enterText: string; fontSize: number; gap: number; radius: number }

export const clampTo = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export function keyLook(data: Record<string, unknown>, isM3: boolean, isDark: boolean): KeyLook {
    const m3c = (saved: unknown, token: string, legacy: string): string => (isM3 && !m3ColorExplicit(saved) ? token : s(saved, legacy));
    const background = m3c(data.keyboardBackground, 'var(--md-sys-color-surface-container-high)', isDark ? '#121212' : '#eceff1');
    const text = m3c(data.keyboardKeyTextColor, 'var(--md-sys-color-on-surface)', legacyInk(isDark));
    // A keyboard painted in its own colors (1.x had no Enter color) would get the theme accent as a
    // foreign color on Enter; it gets its own palette inverted instead.
    const ownPalette = [data.keyboardBackground, data.keyboardKeyColor, data.keyboardKeyTextColor, data.keyboardSpecialKeyColor].some(m3ColorExplicit);
    return {
        background,
        key: m3c(data.keyboardKeyColor, 'var(--md-sys-color-surface)', legacySurface(isDark)),
        text,
        special: m3c(data.keyboardSpecialKeyColor, 'var(--md-sys-color-secondary-container)', isDark ? '#3a3a3a' : '#cfd8dc'),
        enter: m3ColorExplicit(data.keyboardEnterKeyColor) || !ownPalette ? m3c(data.keyboardEnterKeyColor, 'var(--md-sys-color-primary)', legacyAccent(isDark)) : text,
        // The dark accent is a light blue: white on it would fall to 2:1.
        enterText: m3ColorExplicit(data.keyboardEnterKeyTextColor) || m3ColorExplicit(data.keyboardEnterKeyColor) || !ownPalette
            ? m3c(data.keyboardEnterKeyTextColor, 'var(--md-sys-color-on-primary)', legacyInk(!isDark))
            : background,
        fontSize: clampTo(n(data.keyboardFontSize, 18), 8, 64),
        gap: clampTo(n(data.keyboardKeyGap, 6), 0, 32),
        radius: clampTo(n(data.keyboardKeyRadius, 8), 0, 64),
    };
}

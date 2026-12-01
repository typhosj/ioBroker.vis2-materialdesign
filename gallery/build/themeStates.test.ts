import { describe, expect, it } from 'vitest';

import { THEME_NAMES, readDefaults, readEntries, themeStateId } from '../../src-admin/src/themeConfig';
import presets from '../../admin/lib/presets.json';
import { NAMESPACE, m3Presets, m3Schemes, themeStates } from './themeStates';

describe('themeStates', () => {
    const states = themeStates();

    it('holds one state per theme entry under the id the admin writes', () => {
        for (const theme of THEME_NAMES) {
            for (const entry of readEntries({}, theme, readDefaults({}, theme))) {
                expect(states[themeStateId(NAMESPACE, theme, entry.id)]).toBe(entry.value);
            }
        }
    });

    it('starts light, in Material 3, with a parseable baseline scheme', () => {
        expect(states[`${NAMESPACE}.colors.darkTheme`]).toBe('light');
        expect(states[`${NAMESPACE}.designStyle`]).toBe('material3');
        const scheme = JSON.parse(String(states[`${NAMESPACE}.colors.md3Scheme`]));
        expect(scheme.light.primary).toMatch(/^#[0-9a-f]{6}$/);
        expect(scheme.dark.primary).toMatch(/^#[0-9a-f]{6}$/);
        expect(states[`${NAMESPACE}.fonts.md3Font`]).toBe('');
    });

    it('offers exactly the Material 3 color presets of the admin, one scheme each', () => {
        const seeds = presets.material3Colors.map(c => c.seed);
        const schemes = m3Schemes();
        expect(m3Presets().map(p => p.seed)).toEqual(seeds);
        expect(Object.keys(schemes)).toEqual(seeds);
        expect(new Set(Object.values(schemes)).size).toBe(seeds.length);
    });

    it('keeps the baseline under the empty seed, equal to the start scheme', () => {
        expect(m3Schemes()['']).toBe(states[`${NAMESPACE}.colors.md3Scheme`]);
    });

    it('names every preset by the first word of its admin label', () => {
        expect(m3Presets().map(p => p.name)).toEqual(['baseline', 'blue', 'green', 'teal', 'orange']);
    });
});

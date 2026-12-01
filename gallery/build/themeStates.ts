import presets from '../../admin/lib/presets.json';
import { M3_BASELINE_SEED, m3SchemeFromSeed } from '../../src-admin/src/m3scheme';
import { THEME_NAMES, readDefaults, readEntries, themeStateId } from '../../src-admin/src/themeConfig';

export const NAMESPACE = 'vis2-materialdesign.0';

/** The admin's Material 3 color presets; the empty seed is the baseline, as in the admin. */
export function m3Presets(): Array<{ seed: string; name: string }> {
    return presets.material3Colors.map(({ seed, label }) => ({ seed, name: label.split(' ')[0].toLowerCase() }));
}

const schemeJson = (seed: string): string => JSON.stringify(m3SchemeFromSeed(seed || M3_BASELINE_SEED));

export function themeStates(): Record<string, ioBroker.StateValue> {
    const states: Record<string, ioBroker.StateValue> = {};
    for (const theme of THEME_NAMES) {
        for (const entry of readEntries({}, theme, readDefaults({}, theme))) {
            if (entry.value !== undefined) states[themeStateId(NAMESPACE, theme, entry.id)] = entry.value;
        }
    }
    states[`${NAMESPACE}.colors.md3Scheme`] = schemeJson('');
    states[`${NAMESPACE}.colors.darkTheme`] = 'light';
    states[`${NAMESPACE}.designStyle`] = 'material3';
    states[`${NAMESPACE}.fonts.md3Font`] = '';
    return states;
}

export function m3Schemes(): Record<string, string> {
    return Object.fromEntries(m3Presets().map(({ seed }) => [seed, schemeJson(seed)]));
}

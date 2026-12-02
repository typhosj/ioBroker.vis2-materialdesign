import { afterEach, describe, expect, it } from 'vitest';

import adminDe from '../../../admin/i18n/de.json';
import adminEn from '../../../admin/i18n/en.json';
import galleryDe from '../locales/de.json';
import galleryEn from '../locales/en.json';
import { m3Presets } from '../../build/themeStates';
import { currentLang, loadLanguage, parseLang, translate } from './i18n';

afterEach(async () => { await loadLanguage('en'); });

describe('i18n', () => {
    it('parses only en and de, everything else is en', () => {
        expect(parseLang('de')).toBe('de');
        for (const value of ['en', 'fr', '', null, 3]) expect(parseLang(value)).toBe('en');
    });

    it('translates widget keys from admin/i18n and gallery keys from gallery/src/locales', async () => {
        const key = Object.keys(adminDe).find(k => (adminDe as Record<string, string>)[k] !== (adminEn as Record<string, string>)[k])!;
        expect(translate(key)).toBe((adminEn as Record<string, string>)[key]);
        await loadLanguage('de');
        expect(currentLang()).toBe('de');
        expect(translate(key)).toBe((adminDe as Record<string, string>)[key]);
        expect(translate('gallery_reset')).toBe(galleryDe.gallery_reset);
    });

    it('names every Material 3 color preset in English and German', () => {
        for (const { name } of m3Presets()) {
            expect((galleryEn as Record<string, string>)[`gallery_seed_${name}`]).toBeTruthy();
            expect((galleryDe as Record<string, string>)[`gallery_seed_${name}`]).toBeTruthy();
        }
    });

    it('falls back to the key and replaces %s in order', () => {
        expect(translate('no_such_key')).toBe('no_such_key');
        expect(translate('gallery_navigate', 'kitchen')).toBe('Would switch to view “kitchen”');
    });

    it.each([["$&"], ["$'"], ['$`'], ['$$'], ['$1']])('inserts an argument with %s as it is', arg => {
        expect(translate('gallery_navigate', arg)).toBe(`Would switch to view “${arg}”`);
    });

    it('ignores arguments without a %s left, and leaves a %s without argument', () => {
        expect(translate('gallery_navigate', 'a', 'b')).toBe('Would switch to view “a”');
        expect(translate('gallery_navigate')).toBe('Would switch to view “%s”');
    });

    it('keeps both gallery dictionaries on the same key set without collisions', () => {
        expect(Object.keys(galleryDe).sort()).toEqual(Object.keys(galleryEn).sort());
        expect(Object.keys(galleryEn).filter(k => k in adminEn)).toEqual([]);
        expect(Object.keys(galleryEn).every(k => k.startsWith('gallery_'))).toBe(true);
    });
});

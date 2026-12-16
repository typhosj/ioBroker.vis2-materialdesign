import { describe, expect, it } from 'vitest';
import type { RxWidgetInfoAttributesField } from '@iobroker/types-vis-2';

import { applyPreset, isSetValue, overwrittenKeys, withSamples } from './widgetPresets';
import { VisWidget } from './widgetUtils';

const fields = [
    { name: 'textAlign', type: 'select', options: ['start', 'center', 'end'], default: 'start' },
    { name: 'valuesFontSize', type: 'number' },
    { name: 'changeEffectEnabled', type: 'checkbox' },
] as unknown as RxWidgetInfoAttributesField[];

describe('preset helpers', () => {
    it('counts only real values as set', () => {
        expect([undefined, null, ''].map(isSetValue)).toEqual([false, false, false]);
        expect([0, false, 'x'].map(isSetValue)).toEqual([true, true, true]);
    });

    it('applies values and deletes keys set to null', () => {
        expect(applyPreset({ a: 1, b: 2, c: 3 }, { a: 9, b: null })).toEqual({ a: 9, c: 3 });
    });

    it('fills only empty fields with samples and translates the marked ones', () => {
        const sample = { data: { prepandText: 'presetSampleRoom', valueLabelUnit: '°C', image: 'thermometer' }, translated: ['prepandText'] };
        expect(withSamples({ prepandText: '', valueLabelUnit: 'kW' }, sample)).toEqual({
            prepandText: VisWidget.t('presetSampleRoom'),
            valueLabelUnit: 'kW',
            image: 'thermometer',
        });
    });

    it('names a key only when some widget set it to something else', () => {
        const values = { textAlign: 'end', valuesFontSize: 22 };
        expect(overwrittenKeys(values, [{}, { textAlign: 'end' }], fields)).toEqual([]);
        expect(overwrittenKeys(values, [{}, { valuesFontSize: 30 }], fields)).toEqual(['valuesFontSize']);
    });

    // vis-2 writes declared defaults into a fresh widget; such a value is not the user's doing.
    it('ignores a value that only repeats the field default', () => {
        expect(overwrittenKeys({ textAlign: 'end' }, [{ textAlign: 'start' }], fields)).toEqual([]);
        expect(overwrittenKeys({ textAlign: 'end' }, [{ textAlign: 'center' }], fields)).toEqual(['textAlign']);
    });

    it('treats null as overwriting any set value', () => {
        expect(overwrittenKeys({ valuesFontSize: null }, [{ valuesFontSize: 14 }], fields)).toEqual(['valuesFontSize']);
        expect(overwrittenKeys({ changeEffectEnabled: null }, [{ changeEffectEnabled: false }], fields)).toEqual([]);
    });

    // vis-2 hands number fields back as strings.
    it('compares as text', () => {
        expect(overwrittenKeys({ valuesFontSize: 22 }, [{ valuesFontSize: '22' }], fields)).toEqual([]);
    });
});

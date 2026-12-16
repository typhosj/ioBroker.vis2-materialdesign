/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

import type { PresetFieldInfo } from './widgetPresets';

type Field = { name?: string; type?: string; options?: Array<string | { value?: unknown }>; min?: number; max?: number } & Partial<PresetFieldInfo>;
type WidgetModule = { default?: { getWidgetInfo?: () => { visAttrs?: Array<{ fields?: Field[] }> } } };

// The negative pattern keeps the widget test files out of the glob (see widgetAttrs.test.ts).
const modules = import.meta.glob<WidgetModule>(['./MaterialDesign*.tsx', '!./MaterialDesign*.test.tsx'], { eager: true });
const dictionaries = import.meta.glob<Record<string, string>>('../../admin/i18n/*.json', { eager: true, import: 'default' });
const languages = Object.entries(dictionaries).map(([file, words]) => [file.split('/').pop(), words] as const);

const UI_KEYS = ['presetLabel', 'presetButton', 'presetTitle', 'presetConfirm', 'presetNoPreview', 'presetSampleNote'];

const widgets = Object.entries(modules).flatMap(([file, module]) => {
    const fields = (module.default?.getWidgetInfo?.().visAttrs ?? []).flatMap(group => group.fields ?? []);
    const field = fields.find(entry => entry.name === 'presets' && entry.presets);
    return field?.presets && field.sample ? [{ file, fields, presets: field.presets, sample: field.sample }] : [];
});
const cases = widgets.map(widget => [widget.file, widget] as const);

function fits(field: Field, value: unknown): boolean {
    if (value === null) return true;
    switch (field.type) {
        case 'number':
        case 'slider':
            return typeof value === 'number' && (field.min === undefined || value >= field.min) && (field.max === undefined || value <= field.max);
        case 'checkbox':
            return typeof value === 'boolean';
        case 'select':
            return (field.options ?? []).some(option => (typeof option === 'object' ? option.value : option) === value);
        default:
            return typeof value === 'string';
    }
}

describe('widget presets keep the rules of WIDGET_PRESETS_SPEC.md', () => {
    it('finds the widgets with presets', () => {
        expect(widgets.map(widget => widget.file)).toEqual(expect.arrayContaining(['./MaterialDesignValue.tsx', './MaterialDesignIcon.tsx']));
    });

    it.each(cases)('%s starts with Standard, which resets every key the others set', (_file, widget) => {
        const [standard, ...others] = widget.presets;
        expect(standard.id).toBe('standard');
        expect(Object.values(standard.values).every(value => value === null)).toBe(true);
        expect(Object.keys(standard.values).sort()).toEqual([...new Set(others.flatMap(preset => Object.keys(preset.values)))].sort());
    });

    it.each(cases)('%s offers two to four presets besides Standard, with unique ids', (_file, widget) => {
        expect(widget.presets.length - 1).toBeGreaterThanOrEqual(2);
        expect(widget.presets.length - 1).toBeLessThanOrEqual(4);
        expect(new Set(widget.presets.map(preset => preset.id)).size).toBe(widget.presets.length);
    });

    it.each(cases)('%s sets known look options with fitting values only', (_file, widget) => {
        const wrong = widget.presets.flatMap(preset => Object.entries(preset.values).flatMap(([key, value]) => {
            const field = widget.fields.find(entry => entry.name === key && entry.type !== 'custom');
            if (!field) return [`${preset.id}.${key}: unknown`];
            if (field.type === 'color') return [`${preset.id}.${key}: color`];
            if (field.type === 'id' || key in widget.sample.data) return [`${preset.id}.${key}: content`];
            return fits(field, value) ? [] : [`${preset.id}.${key}: ${JSON.stringify(value)} does not fit ${field.type}`];
        }));
        expect(wrong).toEqual([]);
    });

    it.each(cases)('%s samples existing fields only', (_file, widget) => {
        expect(Object.keys(widget.sample.data).filter(key => !widget.fields.some(field => field.name === key))).toEqual([]);
    });

    it.each(languages)('%s translates every preset text', (_lang, words) => {
        const keys = [
            ...UI_KEYS,
            ...widgets.flatMap(widget => [
                ...widget.presets.flatMap(preset => [preset.label, preset.description]),
                ...(widget.sample.translated ?? []).map(key => String(widget.sample.data[key])),
            ]),
        ];
        expect(keys.filter(key => !words[key]?.trim() || words[key] === key)).toEqual([]);
    });
});

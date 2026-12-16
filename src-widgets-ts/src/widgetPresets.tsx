import type { RxWidgetInfoAttributesField } from '@iobroker/types-vis-2';

import type { PresetValues } from './previewRegistry';
import { VisWidget, fieldIsSet } from './widgetUtils';

export interface WidgetPreset {
    id: string;
    /** i18n key of the tile caption */
    label: string;
    /** i18n key of the line under the caption */
    description: string;
    /** `null` deletes the key, so the widget falls back to the field's default */
    values: PresetValues;
}

export interface PreviewSample {
    /** content fields: name, unit, icon, texts */
    data: Record<string, unknown>;
    /** keys of `data` whose value is an i18n key */
    translated?: readonly string[];
    /** state value while the widget has none; a data set for lists and charts */
    value?: unknown;
}

export function isSetValue(value: unknown): boolean {
    return value !== undefined && value !== null && value !== '';
}

export function applyPreset<T extends object>(data: T, values: PresetValues): T {
    const next: Record<string, unknown> = { ...(data as Record<string, unknown>) };
    Object.entries(values).forEach(([key, value]) => {
        if (value === null) {
            delete next[key];
        } else {
            next[key] = value;
        }
    });
    return next as T;
}

export function withSamples<T extends object>(data: T, sample: PreviewSample): T {
    const next: Record<string, unknown> = { ...(data as Record<string, unknown>) };
    Object.entries(sample.data).forEach(([key, value]) => {
        if (!isSetValue(next[key])) {
            next[key] = sample.translated?.includes(key) ? VisWidget.t(String(value)) : value;
        }
    });
    return next as T;
}

export function overwrittenKeys(values: PresetValues, widgets: ReadonlyArray<Record<string, unknown>>, fields: readonly RxWidgetInfoAttributesField[]): string[] {
    return Object.keys(values).filter(key => {
        const field = fields.find(entry => (entry as { name?: string }).name === key);
        return widgets.some(data => {
            const set = field ? fieldIsSet(field, data) : isSetValue(data[key]);
            return set && (values[key] === null || String(data[key]) !== String(values[key]));
        });
    });
}

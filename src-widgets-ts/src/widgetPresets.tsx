import React from 'react';
import type { RxWidgetInfo, RxWidgetInfoAttributesField } from '@iobroker/types-vis-2';

import { previewSources, type PresetValues, type PreviewSource } from './previewRegistry';
import { VisWidget, boundedCount, editorDialogPalette, fieldIsSet } from './widgetUtils';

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

/** Sample of a widget with a min–max range: 40 % of the range. */
export const rangeSample: PreviewSample = { data: {}, value: 0.4 };

/** The state while it has a value, otherwise the range sample. */
export function rangeValue(state: ioBroker.StateValue | undefined, min: number, max: number): ioBroker.StateValue {
    return isSetValue(state) ? (state as ioBroker.StateValue) : min + (max - min) * Number(rangeSample.value);
}

/**
 * List widgets count their rows with a count field (default 1, so always set): the sample rows
 * replace a list read from the editor as a whole while none of its rows has a label.
 */
export function withSampleRows<T extends object>(data: T, sample: PreviewSample, keys = { method: 'listItemDataMethod', count: 'countListItems', label: 'label' }): T {
    const record = data as Record<string, unknown>;
    if (record[keys.method] === 'jsonStringObject') return data;
    for (let index = 0; index < boundedCount(record[keys.count], 1); index++) {
        if (isSetValue(record[`${keys.label}${index}`])) return data;
    }
    return withSamples({ ...record, [keys.count]: undefined } as T, sample);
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

// Known limit: the state value counts as a sample only while `oid` is empty; a datapoint that has
// no value yet still shows the sample value without the note.
export function usesSamples(data: Record<string, unknown>, sample: PreviewSample): boolean {
    return Object.keys(sample.data).some(key => !isSetValue(data[key])) || (sample.value !== undefined && !isSetValue(data.oid));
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

export interface PresetFieldInfo {
    presets: readonly WidgetPreset[];
    sample: PreviewSample;
}

interface EditorProps {
    selectedView?: string;
    selectedWidgets?: string[];
    context?: { views?: Record<string, { widgets?: Record<string, { data?: Record<string, unknown> }> }> };
}

const TILE_WIDTH = 220;
const TILE_HEIGHT = 96;

// Geometry belongs to the canvas, not to the look: copied, it would put the preview where the
// widget stands on the page.
const SKIPPED_STYLE = new Set(['position', 'left', 'top', 'right', 'bottom', 'width', 'height', 'z-index', 'transform', 'cursor', 'outline']);

function copyLook(from: HTMLElement, to: HTMLElement): void {
    to.className = [...from.classList].filter(name => !name.startsWith('vis-editmode') && !name.includes('selected')).join(' ');
    for (let i = 0; i < from.style.length; i++) {
        const property = from.style[i];
        if (!SKIPPED_STYLE.has(property)) {
            to.style.setProperty(property, from.style.getPropertyValue(property), from.style.getPropertyPriority(property));
        }
    }
    const computed = window.getComputedStyle(from);
    ['font-family', 'font-size', 'font-weight', 'color', 'line-height'].forEach(property => to.style.setProperty(property, computed.getPropertyValue(property)));
    // a copied `.vis-widget` class brings vis-2's absolute positioning along
    to.style.setProperty('position', 'relative', 'important');
    to.style.setProperty('left', '0', 'important');
    to.style.setProperty('top', '0', 'important');
}

function Preview(props: { source: PreviewSource; values: PresetValues }): React.JSX.Element {
    const live = props.source.element();
    const width = live?.offsetWidth || 100;
    const height = live?.offsetHeight || 30;
    // Known limit: project CSS scoped to the widget id (`#w000012 …`) does not reach the copy; class rules do.
    const scale = Math.min(1, (TILE_WIDTH - 16) / width, (TILE_HEIGHT - 16) / height);
    const look = React.useRef<HTMLDivElement>(null);
    React.useLayoutEffect(() => {
        if (live && look.current) {
            copyLook(live, look.current);
            look.current.style.setProperty('width', `${width}px`);
            look.current.style.setProperty('height', `${height}px`);
        }
    });
    return (
        <span style={{ alignItems: 'center', background: editorDialogPalette(live).surface, borderRadius: 4, display: 'flex', height: TILE_HEIGHT, justifyContent: 'center', overflow: 'hidden', pointerEvents: 'none' }}>
            <span style={{ flex: 'none', height: height * scale, width: width * scale }}>
                <span style={{ display: 'block', height, transform: `scale(${scale})`, transformOrigin: '0 0', width }}>
                    <div inert ref={look}>{props.source.renderPreview(props.values)}</div>
                </span>
            </span>
        </span>
    );
}

function PresetButton(props: { presets: readonly WidgetPreset[]; sample: PreviewSample; fields: readonly RxWidgetInfoAttributesField[]; data: Record<string, unknown>; editor: EditorProps; onDataChange: (data: Record<string, unknown>) => void }): React.JSX.Element {
    const dialogRef = React.useRef<HTMLDialogElement>(null);
    const titleId = React.useId();
    const [open, setOpen] = React.useState(false);
    const selected = props.editor.selectedWidgets ?? [];
    const close = (): void => {
        dialogRef.current?.close();
        setOpen(false);
    };
    const show = (event: React.MouseEvent<HTMLButtonElement>): void => {
        const dialog = dialogRef.current;
        if (!dialog || dialog.open) return;
        const palette = editorDialogPalette(event.currentTarget.parentElement);
        dialog.style.setProperty('--mdw-editor-dialog-surface', palette.surface);
        dialog.style.setProperty('--mdw-editor-dialog-text', palette.text);
        dialog.style.setProperty('--mdw-editor-dialog-secondary-text', palette.secondaryText);
        setOpen(true);
        dialog.showModal();
    };
    const pick = (preset: WidgetPreset): void => {
        const widgets = props.editor.context?.views?.[props.editor.selectedView ?? '']?.widgets;
        const datas = selected.map(id => widgets?.[id]?.data ?? {});
        const hit = overwrittenKeys(preset.values, datas.length ? datas : [props.data], props.fields);
        if (hit.length && !window.confirm(`${VisWidget.t('presetConfirm')}\n\n${hit.join(', ')}`)) return;
        // only the preset's keys: vis-2 merges them into every selected widget
        props.onDataChange({ ...preset.values });
        close();
    };
    // With several widgets selected vis-2 passes `selectedWidget` as an array; the first one stands for all.
    const source = selected[0] ? previewSources.get(selected[0]) : undefined;
    return (
        <>
            <button className="mdw-editor-button mdw-editor-button--outlined mdw-editor-button--field" onClick={show} title={VisWidget.t('presetTitle')} type="button">
                {VisWidget.t('presetButton')}
            </button>
            <dialog aria-labelledby={titleId} className="mdw-editor-dialog" onClick={event => { if (event.target === event.currentTarget) close(); }} onClose={() => setOpen(false)} ref={dialogRef} style={{ maxWidth: 760 }}>
                <div className="mdw-editor-dialog__paper">
                    <h2 className="mdw-editor-dialog__title" id={titleId}>{VisWidget.t('presetTitle')}</h2>
                    <div className="mdw-editor-dialog__content">
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                            {open
                                ? props.presets.map(preset => (
                                    <button
                                        className="mdw-editor-button mdw-editor-button--outlined"
                                        key={preset.id}
                                        onClick={() => pick(preset)}
                                        style={{ alignItems: 'stretch', color: 'var(--mdw-editor-dialog-text)', display: 'flex', flexDirection: 'column', gap: 6, padding: 8, textAlign: 'start', textTransform: 'none', width: TILE_WIDTH }}
                                        type="button"
                                    >
                                        {source ? <Preview source={source} values={preset.values} /> : null}
                                        <strong>{VisWidget.t(preset.label)}</strong>
                                        <span style={{ fontSize: '85%', opacity: 0.75 }}>{VisWidget.t(preset.description)}</span>
                                    </button>
                                ))
                                : null}
                        </div>
                        {open && (!source || usesSamples(props.data, props.sample)) ? <p>{VisWidget.t(source ? 'presetSampleNote' : 'presetNoPreview')}</p> : null}
                    </div>
                    <div className="mdw-editor-dialog__actions">
                        <button className="mdw-editor-button mdw-editor-button--text" onClick={close} type="button">{VisWidget.t('pickerCancel')}</button>
                    </div>
                </div>
            </dialog>
        </>
    );
}

function presetField(presets: readonly WidgetPreset[], sample: PreviewSample, listId: string, fields: readonly RxWidgetInfoAttributesField[]): RxWidgetInfoAttributesField {
    const field = {
        type: 'custom',
        name: `presets_${listId}`,
        label: 'presetLabel',
        noBinding: true,
        presets,
        sample,
        component: (_field: unknown, data: Record<string, unknown>, onDataChange: (data: Record<string, unknown>) => void, editor: unknown) => (
            <PresetButton data={data} editor={(editor ?? {})} fields={fields} onDataChange={onDataChange} presets={presets} sample={sample} />
        ),
    };
    return field;
}

export function withPresets(info: RxWidgetInfo, presets: readonly WidgetPreset[], sample: PreviewSample, listId: string): RxWidgetInfo {
    const fields = info.visAttrs.flatMap(group => [...group.fields]);
    return {
        ...info,
        visAttrs: info.visAttrs.map(group => (group.name === 'common' ? { ...group, fields: [presetField(presets, sample, listId, fields), ...group.fields] } : group)),
    };
}

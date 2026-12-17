import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RxWidgetInfo, RxWidgetInfoAttributesField } from '@iobroker/types-vis-2';

import { previewSources } from './previewRegistry';
import { applyPreset, isSetValue, overwrittenKeys, withPresets, withSamples, type WidgetPreset } from './widgetPresets';
import { VisWidget, createInfo } from './widgetUtils';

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

    it('leaves the input of applyPreset and withSamples unchanged', () => {
        const data = { a: 1, b: 2 };
        applyPreset(data, { a: 9, b: null });
        withSamples(data, { data: { c: 'x', a: 'y' } });
        expect(data).toEqual({ a: 1, b: 2 });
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

const presets: WidgetPreset[] = [
    { id: 'standard', label: 'presetValueStandard', description: 'presetValueStandardDesc', values: { textAlign: null, valuesFontSize: null } },
    { id: 'big', label: 'presetValueProminent', description: 'presetValueProminentDesc', values: { textAlign: 'end', valuesFontSize: 22 } },
];
const sample = { data: { prepandText: 'presetSampleRoom' }, translated: ['prepandText'], value: 21.5 };
const info = (): RxWidgetInfo => withPresets(createInfo('test-value', 'Value', [{ name: 'common', fields }]), presets, sample, 'test');
type CustomField = { name: string; noBinding?: boolean; component: (field: unknown, data: unknown, onDataChange: unknown, props: unknown) => React.ReactNode };
const presetFieldOf = (): CustomField => info().visAttrs[0].fields[0] as unknown as CustomField;

describe('preset field', () => {
    let container: HTMLDivElement;
    let root: Root;
    const onDataChange = vi.fn();
    const editor = (selected: string[], widgets: Record<string, Record<string, unknown>> = {}) => ({
        selectedView: 'v1',
        selectedWidgets: selected,
        context: { views: { v1: { widgets: Object.fromEntries(Object.entries(widgets).map(([id, data]) => [id, { data }])) } } },
    });
    const mount = (props: unknown, data: Record<string, unknown> = {}): void => {
        const field = presetFieldOf();
        act(() => root.render(<>{field.component(field, data, onDataChange, props)}</>));
    };
    const openDialog = (): HTMLDialogElement => {
        act(() => { container.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        return container.querySelector('dialog')!;
    };
    const tile = (dialog: HTMLDialogElement, label: string): HTMLButtonElement =>
        [...dialog.querySelectorAll('button')].find(button => button.textContent?.includes(VisWidget.t(label)))!;

    beforeAll(() => {
        // jsdom has no modal dialog
        HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
        HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    });
    beforeEach(() => {
        onDataChange.mockReset();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });
    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        previewSources.clear();
        vi.unstubAllGlobals();
    });

    it('comes first in common, as one short button without binding', () => {
        const field = presetFieldOf();
        expect(field.name).toBe('presets_test');
        expect(field.noBinding).toBe(true);
        mount(editor(['w1']));
        expect(container.innerHTML).toContain(`<button class="mdw-editor-button mdw-editor-button--outlined mdw-editor-button--field" title="${VisWidget.t('presetTitle')}" type="button">${VisWidget.t('presetButton')}</button>`);
    });

    it('names the field per list, so vis-2 drops it from a mixed selection', () => {
        const name = (list: string): string => (withPresets(createInfo('t', 'T', [{ name: 'common', fields }]), presets, sample, list).visAttrs[0].fields[0] as { name: string }).name;
        expect(name('value')).not.toBe(name('icon'));
        expect(name('value')).toBe(name('value'));
    });

    it('keeps the live render out of reach of keyboard and screen readers', () => {
        previewSources.set('w1', { renderPreview: values => <i className="probe">{JSON.stringify(values)}</i>, element: () => null });
        mount(editor(['w1']));
        const probe = openDialog().querySelector('i.probe')!;
        expect(probe.closest('[inert]')).not.toBeNull();
        expect(probe.closest('[inert]')!.closest('button')).not.toBeNull();
    });

    it('previews every preset with the first selected widget and notes the samples', () => {
        previewSources.set('w1', { renderPreview: values => <i className="probe">{JSON.stringify(values)}</i>, element: () => null });
        mount(editor(['w1', 'w2']));
        const dialog = openDialog();
        expect([...dialog.querySelectorAll('i.probe')].map(node => node.textContent)).toEqual([
            JSON.stringify(presets[0].values),
            JSON.stringify(presets[1].values),
        ]);
        expect(dialog.textContent).toContain(VisWidget.t('presetSampleNote'));
    });

    it('drops the sample note when the preview uses no sample', () => {
        previewSources.set('w1', { renderPreview: () => <i />, element: () => null });
        mount(editor(['w1']), { prepandText: 'Küche', oid: 'test.0.v' });
        expect(openDialog().textContent).not.toContain(VisWidget.t('presetSampleNote'));
    });

    it('keeps the sample note while the value is a sample', () => {
        previewSources.set('w1', { renderPreview: () => <i />, element: () => null });
        mount(editor(['w1']), { prepandText: 'Küche' });
        expect(openDialog().textContent).toContain(VisWidget.t('presetSampleNote'));
    });

    it('applies the preset keys, null included, and closes', () => {
        const confirm = vi.fn(() => true);
        vi.stubGlobal('confirm', confirm);
        mount(editor(['w1'], { w1: {} }));
        const dialog = openDialog();
        act(() => { tile(dialog, 'presetValueStandard').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        expect(confirm).not.toHaveBeenCalled();
        expect(onDataChange).toHaveBeenCalledWith({ textAlign: null, valuesFontSize: null });
        expect(dialog.open).toBe(false);
    });

    it('asks before overwriting a value of any selected widget, and stops on cancel', () => {
        const confirm = vi.fn(() => false);
        vi.stubGlobal('confirm', confirm);
        mount(editor(['w1', 'w2'], { w1: {}, w2: { valuesFontSize: 30 } }));
        const dialog = openDialog();
        act(() => { tile(dialog, 'presetValueProminent').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        expect(confirm).toHaveBeenCalledWith(`${VisWidget.t('presetConfirm')}\n\nvaluesFontSize`);
        expect(onDataChange).not.toHaveBeenCalled();
    });

    it('keeps the tiles usable without a preview', () => {
        mount(editor(['w1'], { w1: {} }));
        const dialog = openDialog();
        expect(dialog.textContent).toContain(VisWidget.t('presetNoPreview'));
        act(() => { tile(dialog, 'presetValueProminent').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        expect(onDataChange).toHaveBeenCalledWith({ textAlign: 'end', valuesFontSize: 22 });
    });
});

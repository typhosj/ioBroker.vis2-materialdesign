import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RxWidgetInfo } from '@iobroker/types-vis-2';

import words from '../../admin/i18n/en.json';

import MaterialDesignAlerts from './MaterialDesignAlerts';
import MaterialDesignCard from './MaterialDesignCard';
import MaterialDesignIconList from './MaterialDesignIconList';
import MaterialDesignList from './MaterialDesignList';
import MaterialDesignTable from './MaterialDesignTable';
import { VisWidget } from './widgetUtils';

// The table sample rows are one translated JSON string: the test stub of `t` would hand back the key.
beforeEach(() => { vi.spyOn(VisWidget, 't').mockImplementation((key: string) => (words as Record<string, string>)[key] ?? key); });

const fixture = <T,>(value: unknown): T => value as T;
type Values = Record<string, string | number | boolean | null>;
type Widget = typeof MaterialDesignAlerts | typeof MaterialDesignCard | typeof MaterialDesignIconList | typeof MaterialDesignList | typeof MaterialDesignTable;
type Previewable = { state: unknown; renderPreview: (values: Values) => React.JSX.Element; renderWidgetBody: (props: unknown) => React.JSX.Element };

function make(Widget: Widget, rxData: Record<string, unknown>, states: Record<string, unknown> = {}): Previewable {
    const widget = fixture<Previewable>(new Widget(fixture<ConstructorParameters<typeof Widget>[0]>({ context: {}, editMode: true })));
    widget.state = { rxData, values: states };
    return widget;
}
const preview = (Widget: Widget, rxData: Record<string, unknown>, values: Values = {}, states: Record<string, unknown> = {}): string =>
    renderToStaticMarkup(make(Widget, rxData, states).renderPreview(values));

type El = React.ReactElement<Record<string, unknown>>;
function find(node: React.ReactNode, test: (el: El) => boolean): El | undefined {
    if (Array.isArray(node)) return node.map(child => find(child, test)).find(Boolean);
    if (!React.isValidElement(node)) return undefined;
    const el = node as El;
    return test(el) ? el : find(el.props.children as React.ReactNode, test);
}

const presetField = (Widget: { getWidgetInfo: () => RxWidgetInfo }) =>
    Widget.getWidgetInfo().visAttrs.find(group => group.name === 'common')?.fields[0] as { name?: string; presets?: unknown } | undefined;

describe('card, table and alerts presets', () => {
    it('shows sample texts in an empty card, and the own title when set', () => {
        expect(preview(MaterialDesignCard, {})).toContain(VisWidget.t('presetSampleLivingRoom'));
        const own = preview(MaterialDesignCard, { title: 'Garage' });
        expect(own).toContain('Garage');
        expect(own).not.toContain(VisWidget.t('presetSampleLivingRoom'));
        expect(preview(MaterialDesignCard, {}, { cardStyle: 'outlined' })).toContain('mdc-card--outlined');
    });

    it('shows sample rows in a table without rows, and its own rows when it has some', () => {
        const empty = preview(MaterialDesignTable, { countCols: 2 });
        expect(empty).toContain(VisWidget.t('presetSampleRoom'));
        expect(empty).toContain(VisWidget.t('presetSampleKitchen'));
        const own = preview(MaterialDesignTable, { countCols: 1, dataJson: '[{"a":"Garage"}]' });
        expect(own).toContain('Garage');
        expect(own).not.toContain(VisWidget.t('presetSampleKitchen'));
    });

    it('uses the sample rows while the datapoint has none', () => {
        expect(preview(MaterialDesignTable, { oid: 'test.0.rows' })).toContain(VisWidget.t('presetSampleKitchen'));
        expect(preview(MaterialDesignTable, { oid: 'test.0.rows' }, {}, { 'test.0.rows.val': '[{"a":"Garage"}]' })).toContain('Garage');
    });

    it('draws the table preset', () => {
        expect(preview(MaterialDesignTable, {}, { tableLayout: 'cardOutlined' })).toContain('materialdesign-table-card--outlined');
    });

    it('shows the editor example alerts and the preset layout', () => {
        expect(preview(MaterialDesignAlerts, {})).toContain(VisWidget.t('alertsExample'));
        expect(preview(MaterialDesignAlerts, {}, { alertLayouts: 'outlined' })).not.toBe(preview(MaterialDesignAlerts, {}));
    });
});

describe('list and icon list presets', () => {
    it('shows three sample rows in a list without labels', () => {
        for (const Widget of [MaterialDesignList, MaterialDesignIconList]) {
            const html = preview(Widget, { countListItems: 1 });
            for (const key of ['presetSampleKitchen', 'presetSampleBathroom', 'presetSampleOffice']) expect(html, Widget.name).toContain(VisWidget.t(key));
        }
    });

    it('keeps the own rows as soon as one row has a label', () => {
        for (const Widget of [MaterialDesignList, MaterialDesignIconList]) {
            const html = preview(Widget, { countListItems: 2, label1: 'Garage' });
            expect(html, Widget.name).toContain('Garage');
            expect(html, Widget.name).not.toContain(VisWidget.t('presetSampleKitchen'));
        }
    });

    it('never puts sample rows into a JSON list', () => {
        for (const Widget of [MaterialDesignList, MaterialDesignIconList]) {
            expect(preview(Widget, { listItemDataMethod: 'jsonStringObject', json_string_oid: 'test.0.json' }), Widget.name).not.toContain(VisWidget.t('presetSampleKitchen'));
        }
    });

    it('draws the preset over the list data', () => {
        expect(preview(MaterialDesignList, {}, { listLayout: 'cardOutlined' })).toContain('materialdesign-list-card--outlined');
        expect(preview(MaterialDesignIconList, {}, { listLayout: 'cardOutlined' })).toContain('materialdesign-icon-list-item-card--outlined');
    });

    // The live widget owns `listRef` and the locks; the preview must not take them over.
    it('leaves the live refs and locks alone', () => {
        const list = make(MaterialDesignList, {});
        expect(find(list.renderPreview({}), el => el.type === 'ul')?.props.ref).toBeUndefined();
        expect(find(list.renderWidgetBody({}), el => el.type === 'ul')?.props.ref).toBeDefined();

        const icons = make(MaterialDesignIconList, { countListItems: 2, label0: 'Licht', label1: 'Pumpe' });
        const drawn = (icons as unknown as { drawnLocks: Set<string> }).drawnLocks;
        icons.renderPreview({});
        expect(drawn.size).toBe(0);
        icons.renderWidgetBody({});
        expect(drawn.size).toBeGreaterThan(0);
    });

    it('gives each widget its own list, first in the common group', () => {
        expect(presetField(MaterialDesignList)?.name).toBe('presets_list');
        expect(presetField(MaterialDesignIconList)?.name).toBe('presets_iconList');
        expect(presetField(MaterialDesignTable)?.name).toBe('presets_table');
        expect(presetField(MaterialDesignCard)?.name).toBe('presets_card');
        expect(presetField(MaterialDesignAlerts)?.name).toBe('presets_alerts');
    });
});

import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { RxWidgetInfo } from '@iobroker/types-vis-2';

import MaterialDesignChartBar from './MaterialDesignChartBar';
import { sampleWeekdays } from './MaterialDesignChartCanvas';
import MaterialDesignChartJson from './MaterialDesignChartJson';
import MaterialDesignChartLineHistory from './MaterialDesignChartLineHistory';
import MaterialDesignChartPie from './MaterialDesignChartPie';

const fixture = <T,>(value: unknown): T => value as T;
type Values = Record<string, string | number | boolean | null>;
type Widget = typeof MaterialDesignChartBar | typeof MaterialDesignChartPie | typeof MaterialDesignChartJson | typeof MaterialDesignChartLineHistory;
type Config = { data: { labels?: string[]; datasets: Array<Record<string, any>> }; options: Record<string, any> };
type Chart = { state: unknown; series?: unknown; renderPreview: (values: Values) => React.JSX.Element; renderWidgetBody: (props: unknown) => React.JSX.Element };

function make(Widget: Widget, rxData: Record<string, unknown>, states: Record<string, unknown> = {}, context: Record<string, unknown> = {}): Chart {
    const widget = fixture<Chart>(new Widget(fixture<ConstructorParameters<typeof Widget>[0]>({ context, editMode: true })));
    widget.state = { rxData, values: states };
    return widget;
}
const configOf = (element: React.JSX.Element): Config => (element.props as { config: Config }).config;
const preview = (Widget: Widget, rxData: Record<string, unknown>, values: Values = {}, states: Record<string, unknown> = {}): Config =>
    configOf(make(Widget, rxData, states).renderPreview(values));

const presetField = (Widget: { getWidgetInfo: () => RxWidgetInfo }) =>
    Widget.getWidgetInfo().visAttrs.find(group => group.name === 'common')?.fields[0] as { name?: string } | undefined;

describe('chart previews', () => {
    it('draws a sample week in a bar chart without values, and its own bars when a datapoint has one', () => {
        const sample = preview(MaterialDesignChartBar, { dataCount: 1, label0: 'Garage' });
        expect(sample.data.labels).toEqual(sampleWeekdays());
        expect(sample.data.datasets[0].data).toHaveLength(7);
        const own = preview(MaterialDesignChartBar, { dataCount: 1, label0: 'Garage', oid0: 'test.0.a' }, {}, { 'test.0.a.val': 5 });
        expect(own.data.labels).toEqual(['Garage']);
        expect(own.data.datasets[0].data).toEqual([5]);
    });

    it('keeps a value of 0 as data of its own', () => {
        expect(preview(MaterialDesignChartBar, { dataCount: 1, label0: 'Garage', oid0: 'test.0.a' }, {}, { 'test.0.a.val': 0 }).data.labels).toEqual(['Garage']);
    });

    it('draws four sample rooms in a pie without data, and its JSON rows when the datapoint has some', () => {
        expect(preview(MaterialDesignChartPie, {}).data.labels).toEqual(['presetSampleKitchen', 'presetSampleBathroom', 'presetSampleOffice', 'presetSampleLivingRoom']);
        const own = preview(MaterialDesignChartPie, { chartDataMethod: 'jsonStringObject', oid: 'test.0.pie' }, {}, { 'test.0.pie.val': '[{"label":"Garage","value":3}]' });
        expect(own.data.labels).toEqual(['Garage']);
        expect(preview(MaterialDesignChartPie, { chartDataMethod: 'jsonStringObject', oid: 'test.0.pie' }, {}, { 'test.0.pie.val': '[]' }).data.labels).toHaveLength(4);
    });

    it('draws the sample graph in a JSON chart without graphs, and its own graph when it has one', () => {
        const sample = preview(MaterialDesignChartJson, { oid: 'test.0.json' });
        expect(sample.data.labels).toEqual(sampleWeekdays());
        expect(sample.data.datasets.map(dataset => dataset.label)).toEqual(['presetSampleConsumption']);
        const own = preview(MaterialDesignChartJson, { oid: 'test.0.json' }, {}, { 'test.0.json.val': JSON.stringify({ axisLabels: ['a'], graphs: [{ legendText: 'series', data: [1] }] }) });
        expect(own.data.datasets.map(dataset => dataset.label)).toEqual(['series']);
    });

    it('draws a sample week in a line history chart while no history is loaded, and the loaded series when there is one', () => {
        const empty = make(MaterialDesignChartLineHistory, { dataCount: 1 });
        const sample = configOf(empty.renderPreview({}));
        expect(sample.data.datasets).toHaveLength(1);
        expect(sample.data.datasets[0].label).toBe('presetSampleTemperature');
        expect(sample.data.datasets[0].data).toHaveLength(29);
        expect(empty.series).toEqual([]);
        expect(configOf(empty.renderWidgetBody({})).data.datasets).toHaveLength(0);

        const loaded = make(MaterialDesignChartLineHistory, { dataCount: 1, legendText0: 'Flur' });
        loaded.series = [{ oid: 'test.0.t', row: 0, points: [{ ts: 1, val: 20 }, { ts: 2, val: 21 }] }];
        const own = configOf(loaded.renderPreview({}));
        expect(own.data.datasets.map(dataset => dataset.label)).toEqual(['Flur']);
        expect(own.data.datasets[0].data).toHaveLength(2);
    });

    it('does not ask the history adapter for the preview', () => {
        const getHistory = vi.fn(() => Promise.resolve([]));
        const widget = make(MaterialDesignChartLineHistory, { dataCount: 1, historyAdapterInstance: 'history.0', oid0: 'test.0.t' }, {}, { socket: { getHistory } });
        widget.renderPreview({});
        expect(getHistory).not.toHaveBeenCalled();
    });
});

describe('chart presets', () => {
    it('reach the chart', () => {
        expect(preview(MaterialDesignChartBar, {}, { chartType: 'horizontal' }).options.indexAxis).toBe('y');
        expect(preview(MaterialDesignChartPie, {}, { chartType: 'doughnut', doughnutCutOut: 75 }).options.cutout).toBe('75%');
        expect(preview(MaterialDesignChartJson, {}, { chartType: 'line' }).data.datasets[0].type).toBe('line');
        expect(preview(MaterialDesignChartLineHistory, { dataCount: 1 }, { pointSize: 0 }).data.datasets[0].pointRadius).toBe(0);
    });

    it('have their field first in the common group', () => {
        expect(presetField(MaterialDesignChartBar)?.name).toBe('presets_chartBar');
        expect(presetField(MaterialDesignChartPie)?.name).toBe('presets_chartPie');
        expect(presetField(MaterialDesignChartJson)?.name).toBe('presets_chartJson');
        expect(presetField(MaterialDesignChartLineHistory)?.name).toBe('presets_chartLine');
    });
});

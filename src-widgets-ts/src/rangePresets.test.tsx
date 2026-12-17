import type React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { RxWidgetInfo } from '@iobroker/types-vis-2';

import MaterialDesignProgress from './MaterialDesignProgress';
import MaterialDesignProgressCircular from './MaterialDesignProgressCircular';
import MaterialDesignRoundSlider from './MaterialDesignRoundSlider';
import MaterialDesignSlider from './MaterialDesignSlider';

const fixture = <T,>(value: unknown): T => value as T;
type Values = Record<string, string | number | boolean | null>;
type Widget = typeof MaterialDesignSlider | typeof MaterialDesignRoundSlider | typeof MaterialDesignProgress | typeof MaterialDesignProgressCircular;
type Previewable = { state: unknown; renderPreview: (values: Values) => React.JSX.Element };

function preview(Widget: Widget, rxData: Record<string, unknown>, values: Values = {}, states: Record<string, unknown> = {}): string {
    const widget = fixture<Previewable>(new Widget(fixture<ConstructorParameters<typeof Widget>[0]>({ context: {} })));
    widget.state = { rxData, values: states };
    return renderToStaticMarkup(widget.renderPreview(values));
}

const presetField = (Widget: { getWidgetInfo: () => RxWidgetInfo }) =>
    Widget.getWidgetInfo().visAttrs.find(group => group.name === 'common')?.fields[0] as { name?: string; presets?: unknown } | undefined;

describe('slider and progress presets', () => {
    it('shows 40 % of the range while the state has no value', () => {
        for (const Widget of [MaterialDesignSlider, MaterialDesignRoundSlider, MaterialDesignProgress, MaterialDesignProgressCircular]) {
            expect(preview(Widget, {}), Widget.name).toContain('aria-valuenow="40"');
        }
    });

    it('takes the sample from the widget range', () => {
        expect(preview(MaterialDesignSlider, { min: 10, max: 20 })).toContain('aria-valuenow="14"');
        expect(preview(MaterialDesignRoundSlider, { min: 10, max: 20 })).toContain('aria-valuenow="14"');
        expect(preview(MaterialDesignProgress, { min: 10, max: 20, valueLabelStyle: 'progressValue' })).toContain('>14<');
    });

    it('keeps a state that has a value', () => {
        const states = { 'test.0.level.val': 25 };
        expect(preview(MaterialDesignSlider, { oid: 'test.0.level' }, {}, states)).toContain('aria-valuenow="25"');
        expect(preview(MaterialDesignProgressCircular, { oid: 'test.0.level' }, {}, states)).toContain('aria-valuenow="25"');
    });

    it('draws the preset over the widget data', () => {
        expect(preview(MaterialDesignSlider, {}, { knobSize: 'knobBig' })).toContain('big-size');
        expect(preview(MaterialDesignRoundSlider, {}, { startAngle: 180, arcLength: 180 })).not.toBe(preview(MaterialDesignRoundSlider, {}));
        expect(preview(MaterialDesignProgress, {})).toContain('v-progress-linear--rounded');
        expect(preview(MaterialDesignProgress, {}, { progressRounded: false })).not.toContain('v-progress-linear--rounded');
        expect(preview(MaterialDesignProgressCircular, {}, { progressCircularRotate: 270 })).toContain('rotate(270deg)');
    });

    it('gives each widget its own list, first in the common group', () => {
        expect(presetField(MaterialDesignSlider)?.name).toBe('presets_slider');
        expect(presetField(MaterialDesignRoundSlider)?.name).toBe('presets_roundSlider');
        expect(presetField(MaterialDesignProgress)?.name).toBe('presets_progress');
        expect(presetField(MaterialDesignProgressCircular)?.name).toBe('presets_progressCircular');
    });
});

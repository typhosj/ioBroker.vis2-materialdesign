import type React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { RxWidgetInfo } from '@iobroker/types-vis-2';

import MaterialDesignAutocomplete from './MaterialDesignAutocomplete';
import MaterialDesignInput from './MaterialDesignInput';
import MaterialDesignSelect from './MaterialDesignSelect';
import { VisWidget } from './widgetUtils';

const fixture = <T,>(value: unknown): T => value as T;
type Values = Record<string, string | number | boolean | null>;
type Previewable = { state: unknown; localValue?: unknown; renderPreview: (values: Values) => React.JSX.Element };

function preview(Widget: typeof MaterialDesignInput | typeof MaterialDesignSelect, rxData: Record<string, unknown>, values: Values = {}, states: Record<string, unknown> = {}, local?: string): string {
    const widget = fixture<Previewable>(new Widget(fixture<ConstructorParameters<typeof Widget>[0]>({ context: {} })));
    widget.state = { rxData, values: states };
    widget.localValue = local;
    return renderToStaticMarkup(widget.renderPreview(values));
}

const presetField = (Widget: { getWidgetInfo: () => RxWidgetInfo }) =>
    Widget.getWidgetInfo().visAttrs.find(group => group.name === 'common')?.fields[0] as { name?: string; presets?: unknown } | undefined;

describe('input field presets', () => {
    it('shows sample label and value in an empty input, but no sample unit', () => {
        const html = preview(MaterialDesignInput, {});
        expect(html).toContain(VisWidget.t('presetSampleSetpoint'));
        expect(html).toContain('21.5');
        expect(html).not.toContain('°C');
    });

    // The preview shows what the datapoint holds, not a half-typed value.
    it('leaves the value being typed out of the input preview', () => {
        const html = preview(MaterialDesignInput, { oid: 'test.0.t' }, {}, { 'test.0.t.val': 19 }, '1234');
        expect(html).toContain('19');
        expect(html).not.toContain('1234');
    });

    it('draws the preset layout in input and select', () => {
        expect(preview(MaterialDesignInput, {}, { inputLayout: 'outlined' })).toContain('v-text-field--outlined');
        // Select draws the outline as a fieldset, without the class.
        expect(preview(MaterialDesignSelect, {}, { inputLayout: 'outlined' })).toContain('<fieldset');
        expect(preview(MaterialDesignSelect, {})).not.toContain('<fieldset');
    });

    it('shows the sample label in an empty select', () => {
        expect(preview(MaterialDesignSelect, {})).toContain(VisWidget.t('presetSampleMode'));
    });

    // One field name lets a mixed selection of the three share the list.
    it('puts the shared list first into the common group of all three', () => {
        for (const Widget of [MaterialDesignInput, MaterialDesignSelect, MaterialDesignAutocomplete]) {
            const field = presetField(Widget);
            expect(field?.presets).toBeDefined();
            expect(field?.name).toBe('presets_inputField');
        }
    });
});

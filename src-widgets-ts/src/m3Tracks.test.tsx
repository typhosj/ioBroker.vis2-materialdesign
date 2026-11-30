import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import MaterialDesignIconButtonSlider from './MaterialDesignIconButtonSlider';
import MaterialDesignProgress from './MaterialDesignProgress';
import MaterialDesignProgressCircular from './MaterialDesignProgressCircular';
import MaterialDesignRoundSlider from './MaterialDesignRoundSlider';
import MaterialDesignSlider from './MaterialDesignSlider';

function fixture<T>(value: unknown): T { return value as T; }

type Kind = new (props: never) => { state: unknown; renderWidgetBody(props: never): React.ReactNode };
const KINDS: [string, Kind, string, Record<string, unknown>][] = [
    ['Slider', MaterialDesignSlider, 'colorAfterThumb', {}],
    ['Round Slider', MaterialDesignRoundSlider, 'colorAfterThumb', {}],
    ['Progress', MaterialDesignProgress, 'colorProgressBackground', {}],
    ['Progress Circular', MaterialDesignProgressCircular, 'colorProgressBackground', {}],
    ['Icon Button Slider', MaterialDesignIconButtonSlider, 'backgroundColor', { showAlways: true }],
];

function markup(Kind: Kind, rxData: Record<string, unknown>): string {
    const widget = new Kind(fixture<never>({ context: { setValue: vi.fn() }, editMode: false }));
    widget.state = { rxData: { oid: 'test.0.level', ...rxData }, values: { 'test.0.level.val': 40 } };
    return renderToStaticMarkup(widget.renderWidgetBody(fixture<never>({ id: 'w1' })) as React.ReactElement);
}

// The M3 dialog and the inactive track shared surface-container-high, so a slider in a dialog lost its track.
describe('Material 3 inactive track', () => {
    it.each(KINDS)('%s takes secondary-container, not a surface color', (_name, Kind, _field, extra) => {
        const html = markup(Kind, { designStyle: 'material3', ...extra });
        expect(html).toContain('var(--md-sys-color-secondary-container)');
        expect(html).not.toContain('var(--md-sys-color-surface-container-high)');
    });

    it.each(KINDS)('%s keeps a saved track color and the Classic default', (_name, Kind, field, extra) => {
        expect(markup(Kind, { designStyle: 'material3', [field]: '#ff0000', ...extra })).toContain('#ff0000');
        expect(markup(Kind, { ...extra })).not.toContain('secondary-container');
    });
});

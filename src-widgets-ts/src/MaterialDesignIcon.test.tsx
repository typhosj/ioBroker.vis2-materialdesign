import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import MaterialDesignIcon from './MaterialDesignIcon';

const fixture = <T,>(value: unknown): T => value as T;
const preview = (rxData: Record<string, unknown>, values: Record<string, string | number | boolean | null> = {}): string => {
    const instance = new MaterialDesignIcon(fixture<ConstructorParameters<typeof MaterialDesignIcon>[0]>({ context: {} }));
    instance.state = fixture<typeof instance.state>({ rxData, values: {} });
    return renderToStaticMarkup(instance.renderPreview(values));
};

describe('Icon preset preview', () => {
    it('shows the sample icon in an empty widget', () => {
        expect(preview({})).toContain('lightbulb-outline');
    });

    it('keeps the icon the user picked', () => {
        const html = preview({ mdwIcon: 'fan' });
        expect(html).toContain('fan');
        expect(html).not.toContain('lightbulb-outline');
    });

    it('draws the preset size', () => {
        expect(preview({}, { mdwIconSize: 24 })).toContain('font-size:24px');
    });
});

import React from 'react';
import { describe, expect, it } from 'vitest';

import { previewSources, type PresetValues } from './previewRegistry';
import { VisWidget } from './widgetUtils';

const fixture = <T>(value: unknown): T => value as T;
const socket = { subscribeState: () => Promise.resolve(), unsubscribeState: () => undefined };
const props = (id: string) => fixture<ConstructorParameters<typeof VisWidget>[0]>({ id, context: { socket } });

class WithPreview extends VisWidget {
    renderPreview(values: PresetValues): React.JSX.Element {
        return React.createElement('span', null, JSON.stringify(values));
    }
}

describe('preview registry', () => {
    it('registers a widget with renderPreview while it is mounted', () => {
        const widget = new WithPreview(props('w000001'));
        widget.state = fixture<typeof widget.state>({ rxData: {} });
        widget.componentDidMount();
        expect(previewSources.get('w000001')?.renderPreview({ a: 1 }).props.children).toBe('{"a":1}');
        widget.componentWillUnmount();
        expect(previewSources.has('w000001')).toBe(false);
    });

    it('leaves a widget without renderPreview out', () => {
        const widget = new VisWidget(props('w000002'));
        widget.state = fixture<typeof widget.state>({ rxData: {} });
        widget.componentDidMount();
        expect(previewSources.has('w000002')).toBe(false);
        widget.componentWillUnmount();
    });
});

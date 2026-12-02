import React, { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mount } from '../ui/testRender';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Each load is a promise the test settles itself, in any order.
const loads = new Map<string, { resolve(value: unknown): void; reject(error: unknown): void }>();
vi.mock('../runtime/widgets', async importOriginal => {
    const actual = await importOriginal<typeof import('../runtime/widgets')>();
    return {
        ...actual,
        loadWidget: (module: string) => new Promise((resolve, reject) => { loads.set(module, { resolve, reject }); }),
    };
});

const { WidgetBoundary, WidgetInstance, useToast } = await import('./Stage');
const { copyText, useEntry } = await import('./WidgetPage');
const { widgetIndex } = await import('../runtime/widgets');

const [first, second] = widgetIndex;
const widgetClass = (label: string) => Object.assign(() => <span data-widget={label} />, {
    getWidgetInfo: () => ({ id: `tpl-${label}`, visSet: 'x', visName: label, visAttrs: [{ name: 'common', fields: [] }] }),
});
const settle = async (module: string, outcome: 'resolve' | 'reject', label = module): Promise<void> => {
    await act(async () => {
        const load = loads.get(module)!;
        if (outcome === 'resolve') load.resolve(widgetClass(label));
        else load.reject(new Error('Failed to fetch dynamically imported module'));
        await Promise.resolve();
    });
};

beforeEach(() => loads.clear());
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('WidgetBoundary', () => {
    const Throws = ({ fail }: { fail: boolean }) => { if (fail) throw new Error('widget broke'); return <span data-ok="" />; };

    it('shows a message instead of blanking the page, and tries again once the data changes', () => {
        const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        try {
            const a = {};
            const view = mount(<div><p data-rest="" /><WidgetBoundary resetKey={a}><Throws fail /></WidgetBoundary></div>);
            expect(view.root.querySelector('[role="alert"]')).not.toBeNull();
            expect(view.root.querySelector('[data-rest]')).not.toBeNull();
            view.rerender(<div><p data-rest="" /><WidgetBoundary resetKey={a}><Throws fail={false} /></WidgetBoundary></div>);
            expect(view.root.querySelector('[role="alert"]')).not.toBeNull();
            view.rerender(<div><p data-rest="" /><WidgetBoundary resetKey={{}}><Throws fail={false} /></WidgetBoundary></div>);
            expect(view.root.querySelector('[role="alert"]')).toBeNull();
            expect(view.root.querySelector('[data-ok]')).not.toBeNull();
            view.unmount();
        } finally {
            errors.mockRestore();
        }
    });
});

describe('useEntry', () => {
    const Probe = ({ name }: { name: string }) => {
        const state = useEntry(name);
        return <output data-name={state.name} data-module={state.entry?.module ?? ''} data-failed={state.failed ?? ''} />;
    };
    const out = (root: HTMLElement) => root.querySelector('output')!.dataset;

    it('a slower load of the previous widget does not replace the current one', async () => {
        const view = mount(<Probe name={first.name} />);
        view.rerender(<Probe name={second.name} />);
        await settle(second.module, 'resolve');
        await settle(first.module, 'resolve');
        expect(out(view.root)).toMatchObject({ name: second.name, module: second.module, failed: '' });
        view.unmount();
    });

    it('answers nothing for a new name until its own load is done', async () => {
        const view = mount(<Probe name={first.name} />);
        await settle(first.module, 'resolve');
        view.rerender(<Probe name={second.name} />);
        expect(out(view.root)).toMatchObject({ name: second.name, module: '' });
        view.unmount();
    });

    it.each([['an unknown name', 'NoSuchWidget', 'unknown'], ['an empty name', '', 'unknown']])('reports %s', (_n, name, failed) => {
        const view = mount(<Probe name={name} />);
        expect(out(view.root).failed).toBe(failed);
        view.unmount();
    });

    it('reports a load that fails, as after a new release with other chunk names', async () => {
        const view = mount(<Probe name={first.name} />);
        await settle(first.module, 'reject');
        expect(out(view.root).failed).toBe('load');
        view.unmount();
    });
});

describe('WidgetInstance', () => {
    const runtime = { store: { setState: vi.fn() }, socket: {} } as never;
    const query = { theme: 'light', style: 'material3', lang: 'en', test: true } as never;
    const instance = (module: string) => <WidgetInstance data={{}} module={module} query={query} runtime={runtime} size={{ width: 100, height: 40 }} />;

    it('shows a message when the widget module cannot be loaded', async () => {
        const view = mount(instance(first.module));
        await settle(first.module, 'reject');
        expect(view.root.querySelector('[role="alert"]')).not.toBeNull();
        view.unmount();
    });

    it('never draws the previous widget after a switch', async () => {
        const view = mount(instance(first.module));
        view.rerender(instance(second.module));
        await settle(first.module, 'resolve', 'old');
        expect(view.root.querySelector('[data-widget]')).toBeNull();
        await settle(second.module, 'resolve', 'new');
        expect(view.root.querySelector('[data-widget]')?.getAttribute('data-widget')).toBe('new');
        view.unmount();
    });
});

describe('copyText', () => {
    afterEach(() => { vi.unstubAllGlobals(); });

    it.each([
        ['no clipboard (no secure context)', undefined, false],
        ['a refused write', { writeText: () => Promise.reject(new Error('denied')) }, false],
        ['a write that throws at once', { writeText: () => { throw new Error('denied'); } }, false],
        ['a successful write', { writeText: () => Promise.resolve() }, true],
    ])('%s -> %s', async (_name, clipboard, ok) => {
        vi.stubGlobal('navigator', { ...navigator, clipboard });
        expect(await copyText('{}')).toBe(ok);
    });
});

describe('useToast', () => {
    it('hides the text after the time and leaves no timer behind on unmount', () => {
        vi.useFakeTimers();
        let api: ReturnType<typeof useToast> | undefined;
        const Probe = () => { api = useToast(1000); return api.element; };
        const view = mount(<Probe />);
        act(() => api!.show('hello'));
        expect(view.root.textContent).toBe('hello');
        act(() => { vi.advanceTimersByTime(1000); });
        expect(view.root.textContent).toBe('');
        act(() => api!.show('again'));
        view.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });
});

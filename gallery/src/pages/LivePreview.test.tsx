import React, { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { installShim } from '../runtime/GalleryRxWidget';
import { createRuntime } from '../runtime/runtime';
import { DEFAULT_QUERY } from '../state';
import { mount } from '../ui/testRender';
import { LivePreview, fitScale } from './LivePreview';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeAll(() => installShim());
let cleanup: () => void = () => undefined;
afterEach(() => cleanup());

describe('fitScale', () => {
    it('never enlarges and fits the tighter axis', () => {
        expect(fitScale({ width: 160, height: 48 }, { width: 280, height: 160 })).toBe(1);
        expect(fitScale({ width: 420, height: 440 }, { width: 280, height: 160 })).toBeCloseTo(160 / 440);
        expect(fitScale({ width: 'fill', height: 64 }, { width: 300, height: 160 })).toBeCloseTo(0.5);
    });
});

describe('LivePreview', () => {
    it('loads nothing until the card scrolls into view, then renders the widget inert', async () => {
        let trigger: (entries: Array<{ isIntersecting: boolean }>) => void = () => undefined;
        vi.stubGlobal('IntersectionObserver', class { constructor(cb: typeof trigger) { trigger = cb; } observe() {} disconnect() {} });
        const view = mount(<LivePreview box={{ width: 280, height: 160 }} module="MaterialDesignSwitch" query={DEFAULT_QUERY} runtime={createRuntime({ test: true })} />);
        cleanup = () => { view.unmount(); vi.unstubAllGlobals(); };
        expect(view.root.querySelector('[inert]')).toBeNull();
        act(() => trigger([{ isIntersecting: true }]));
        await vi.waitFor(() => expect(view.root.querySelector('[inert]')?.children.length).toBeGreaterThan(0), { timeout: 15_000 });
    });
    it('scales the widget to the measured width of its box and sizes the box to it', async () => {
        let trigger: (entries: Array<{ isIntersecting: boolean }>) => void = () => undefined;
        vi.stubGlobal('IntersectionObserver', class { constructor(cb: typeof trigger) { trigger = cb; } observe() {} disconnect() {} });
        vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
        const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
        const view = mount(<LivePreview box={{ width: 280, height: 120 }} module="MaterialDesignSwitch" query={DEFAULT_QUERY} runtime={createRuntime({ test: true })} />);
        cleanup = () => { view.unmount(); width.mockRestore(); vi.unstubAllGlobals(); };
        act(() => trigger([{ isIntersecting: true }]));
        await vi.waitFor(() => expect(view.root.querySelector('[inert]')).not.toBeNull(), { timeout: 15_000 });
        const inert = view.root.querySelector<HTMLElement>('[inert]')!;
        const scale = Number(/scale\(([\d.]+)\)/.exec(inert.style.transform)![1]);
        expect(scale).toBeCloseTo(Math.min(1, 100 / parseFloat(inert.style.width), 120 / parseFloat(inert.style.height)));
        const sizer = inert.parentElement!;
        expect(parseFloat(sizer.style.width)).toBeCloseTo(parseFloat(inert.style.width) * scale);
        expect(parseFloat(sizer.style.width)).toBeLessThanOrEqual(100.01);
        expect(view.root.querySelector<HTMLElement>('.g-live-preview')!.style.maxWidth).toBe('280px');
    });
    // Without a style of its own, the preview took the M3 insert default and ignored the Classic switch.
    it('follows the style switch of the gallery', async () => {
        let trigger: (entries: Array<{ isIntersecting: boolean }>) => void = () => undefined;
        vi.stubGlobal('IntersectionObserver', class { constructor(cb: typeof trigger) { trigger = cb; } observe() {} disconnect() {} });
        const runtime = createRuntime({ test: true });
        runtime.store.setState('vis2-materialdesign.0.designStyle', 'legacy', true);
        const view = mount(<LivePreview box={{ width: 280, height: 160 }} module="MaterialDesignSwitch" query={{ ...DEFAULT_QUERY, style: 'legacy' }} runtime={runtime} />);
        cleanup = () => { view.unmount(); vi.unstubAllGlobals(); };
        act(() => trigger([{ isIntersecting: true }]));
        await vi.waitFor(() => expect(view.root.querySelector('[inert]')?.children.length).toBeGreaterThan(0), { timeout: 15_000 });
        expect(view.root.querySelector('.mdw-style-material3')).toBeNull();
    });
});

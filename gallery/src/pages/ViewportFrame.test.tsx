import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { DEFAULT_QUERY } from '../state';
import { mount } from '../ui/testRender';
import { DashboardPage } from './DashboardPage';
import { ViewportFrame, frameScale, roomHeight } from './Stage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let cleanup: () => void = () => undefined;
afterEach(() => cleanup());

const style = (node: React.JSX.Element): string => {
    const view = mount(node); cleanup = view.unmount;
    return view.root.querySelector('iframe')!.getAttribute('style') ?? '';
};
const outerStyle = (node: React.JSX.Element): string => {
    const view = mount(node); cleanup = view.unmount;
    return view.root.querySelector('.g-frame-outer')!.getAttribute('style') ?? '';
};

describe('frameScale', () => {
    const tablet = { width: 1920, height: 1200 };
    it('scales to the width only in width mode', () => {
        expect(frameScale('width', tablet, 960, 300)).toBe(0.5);
    });
    it('scales to whichever of width and height is tighter in contain mode', () => {
        expect(frameScale('contain', tablet, 960, 1000)).toBe(0.5);
        expect(frameScale('contain', tablet, 1600, 600)).toBe(0.5);
    });
    it('never scales up and never scales in none mode', () => {
        expect(frameScale('contain', tablet, 4000, 4000)).toBe(1);
        expect(frameScale('width', tablet, 4000, 4000)).toBe(1);
        expect(frameScale('none', tablet, 960, 600)).toBe(1);
    });
    it('ignores a room that is not measured yet (zero or negative)', () => {
        expect(frameScale('contain', tablet, 0, 0)).toBe(1);
        expect(frameScale('contain', tablet, 960, -20)).toBe(0.5);
        expect(frameScale('contain', tablet, 0, 600)).toBe(0.5);
    });
});

describe('roomHeight', () => {
    it('is the window height below the frame top, minus a gap', () => {
        expect(roomHeight(1000, 200)).toBe(760);
    });
    it('keeps at least half the window when the frame starts far down', () => {
        expect(roomHeight(1000, 900)).toBe(500);
        expect(roomHeight(1000, 4000)).toBe(500);
    });
});

describe('ViewportFrame', () => {
    it('fits the window when the route names no viewport', () => {
        expect(style(<ViewportFrame path={['widget', 'Switch']} query={DEFAULT_QUERY} />)).toContain('width: 100%');
    });
    it.each([['phone', 390], ['tablet', 1920], ['desktop', 1920]] as const)('frames an explicit %s viewport', (vp, width) => {
        expect(style(<ViewportFrame device={vp} path={['widget', 'Switch']} query={{ ...DEFAULT_QUERY, vp }} />)).toContain(`width: ${width}px`);
    });
    it('fits the window for an explicit fit', () => {
        expect(style(<ViewportFrame path={['widget', 'Switch']} query={{ ...DEFAULT_QUERY, vp: 'fit' }} />)).toContain('width: 100%');
    });
});

describe('DashboardPage viewport', () => {
    it.each([['tablet', 1920], ['phone', 390]] as const)('shows the %s board in its own device by default', (name, width) => {
        expect(style(<DashboardPage name={name} query={DEFAULT_QUERY} />)).toContain(`width: ${width}px`);
    });
    it('shows the board whole by default and at actual size with scrolling for vp=fit', () => {
        expect(outerStyle(<DashboardPage name="tablet" query={DEFAULT_QUERY} />)).not.toContain('overflow: auto');
        expect(style(<DashboardPage name="tablet" query={{ ...DEFAULT_QUERY, vp: 'fit' }} />)).toContain('width: 1920px');
        expect(style(<DashboardPage name="tablet" query={{ ...DEFAULT_QUERY, vp: 'fit' }} />)).toContain('scale(1)');
        expect(outerStyle(<DashboardPage name="tablet" query={{ ...DEFAULT_QUERY, vp: 'fit' }} />)).toContain('overflow: auto');
    });
    it('names the two dashboard modes and shows the scale when the board is shrunk', () => {
        const width = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!;
        Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 960 });
        try {
            const view = mount(<DashboardPage name="tablet" query={DEFAULT_QUERY} />); cleanup = view.unmount;
            expect([...view.root.querySelectorAll('[role="group"] button')].map(b => b.textContent)).toEqual(['Show whole', 'Actual size 1:1']);
            expect(view.root.querySelector('.g-scale')?.textContent).toBe('Scaled to 50 %');
        } finally {
            Object.defineProperty(Element.prototype, 'clientWidth', width);
        }
    });
});

import React, { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createRuntime } from '../runtime/runtime';
import { parseRoute } from '../state';
import { mount } from '../ui/testRender';
import { navSections } from './navigation';
import { Shell } from './Shell';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let cleanup: () => void = () => undefined;
afterEach(() => cleanup());

const type = (input: Element, value: string): void => {
    act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
};

describe('navSections', () => {
    it('lists overview, every family once, the dashboards and About in groups of their own, with the current family marked', () => {
        const sections = navSections(parseRoute('#/family/charts?theme=dark'));
        const items = sections.flatMap(s => s.items);
        expect(items.filter(i => i.current).map(i => i.href)).toEqual(['#/family/charts?theme=dark']);
        expect(sections.map(s => s.label)).toEqual([undefined, 'Widgets', 'Example dashboards', undefined]);
        expect(sections[1].items.every(i => i.href.startsWith('#/family/'))).toBe(true);
        expect(sections[1].items.length).toBe(11);
        expect(sections[2].items.map(i => i.href)).toEqual(['#/dashboard/tablet?theme=dark', '#/dashboard/phone?theme=dark']);
        expect(sections[3]).toEqual({ divided: true, items: [expect.objectContaining({ href: '#/about?theme=dark', current: false })] });
    });
    it('marks About on the About page', () => {
        expect(navSections(parseRoute('#/about')).flatMap(s => s.items).filter(i => i.current).map(i => i.href)).toEqual(['#/about']);
    });
    it('marks the family of the open widget page', () => {
        const items = navSections(parseRoute('#/widget/Calendar')).flatMap(s => s.items);
        expect(items.find(i => i.current)?.href).toBe('#/family/calendar');
    });
    it('marks nothing for an unknown widget or family', () => {
        expect(navSections(parseRoute('#/widget/Nope')).flatMap(s => s.items).some(i => i.current)).toBe(false);
        expect(navSections(parseRoute('#/family/nope')).flatMap(s => s.items).some(i => i.current)).toBe(false);
    });
});

describe('Shell', () => {
    it('renders the top app bar with theme, style and language groups and a labelled navigation', () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1700 });
        const view = mount(<Shell onSearch={() => undefined} route={parseRoute('#/')} runtime={createRuntime({ test: true })} search=""><p>content</p></Shell>); cleanup = view.unmount;
        const groups = [...view.root.querySelectorAll('[role="group"]')].map(g => g.getAttribute('aria-label'));
        expect(groups.length).toBe(4);
        expect(view.root.querySelector('nav')).not.toBeNull();
        expect(view.root.querySelector('input[type="search"]')).not.toBeNull();
        expect(view.root.querySelector('main')!.textContent).toBe('content');
    });
    it('hides the drawer behind a menu button below 1240 px', () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 });
        const view = mount(<Shell onSearch={() => undefined} route={parseRoute('#/')} runtime={createRuntime({ test: true })} search=""><p /></Shell>); cleanup = view.unmount;
        expect(view.root.querySelector('nav')).toBeNull();
        act(() => view.root.querySelector<HTMLButtonElement>('.g-topbar .mdi-menu')!.click());
        expect(view.root.querySelector('nav')).not.toBeNull();
    });
    it.each([360, 1000])('keeps theme, style and language out of the top bar at %i px and puts them at the top of the drawer', width => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
        const view = mount(<Shell onSearch={() => undefined} route={parseRoute('#/')} runtime={createRuntime({ test: true })} search=""><p /></Shell>); cleanup = view.unmount;
        expect(view.root.querySelectorAll('.g-topbar [role="group"]').length).toBe(0);
        act(() => view.root.querySelector<HTMLButtonElement>('.g-topbar .mdi-menu')!.click());
        const drawer = view.root.querySelector('[role="dialog"]')!;
        expect(drawer.querySelectorAll('[role="group"]').length).toBe(4);
        const nav = drawer.querySelector('nav')!;
        expect(nav.firstElementChild!.textContent).toBe('Display');
        expect(nav.firstElementChild!.nextElementSibling!.querySelectorAll('[role="group"]').length).toBe(4);
        expect(nav.querySelector('[role="group"]')!.compareDocumentPosition(nav.querySelector('.g-drawer-item')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    it('keeps the groups in the top bar and no display block in the drawer from 1240 px', () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1240 });
        const view = mount(<Shell onSearch={() => undefined} route={parseRoute('#/')} runtime={createRuntime({ test: true })} search=""><p /></Shell>); cleanup = view.unmount;
        expect(view.root.querySelectorAll('.g-topbar [role="group"]').length).toBe(4);
        expect(view.root.querySelectorAll('nav [role="group"]').length).toBe(0);
    });
    it('offers the Material 3 color presets only in Material 3 and writes the seed to the route', () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1700 });
        const legacy = mount(<Shell onSearch={() => undefined} route={parseRoute('#/?style=legacy')} runtime={createRuntime({ test: true })} search=""><p /></Shell>);
        expect(legacy.root.querySelectorAll('.g-topbar [role="group"]').length).toBe(3);
        legacy.unmount();
        const view = mount(<Shell onSearch={() => undefined} route={parseRoute('#/widget/Switch?theme=dark')} runtime={createRuntime({ test: true })} search=""><p /></Shell>); cleanup = view.unmount;
        const swatches = [...view.root.querySelectorAll<HTMLButtonElement>('.g-swatches button')];
        expect(swatches.map(b => b.getAttribute('aria-label'))).toEqual(['Baseline (purple)', 'Blue', 'Green', 'Teal', 'Orange']);
        expect(swatches[0].getAttribute('aria-pressed')).toBe('true');
        act(() => swatches[1].click());
        expect(location.hash).toBe('#/widget/Switch?theme=dark&seed=%230061a4');
    });
    it('drops the seed again for the baseline', () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1700 });
        const view = mount(<Shell onSearch={() => undefined} route={parseRoute('#/?seed=%230061a4')} runtime={createRuntime({ test: true })} search=""><p /></Shell>); cleanup = view.unmount;
        const swatches = [...view.root.querySelectorAll<HTMLButtonElement>('.g-swatches button')];
        expect(swatches[1].getAttribute('aria-pressed')).toBe('true');
        act(() => swatches[0].click());
        expect(location.hash).toBe('#/');
    });
    it.each(['#/widget/Switch', '#/about'])('typing in the search on %s opens the overview, keeps the query and drops the variant', from => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1700 });
        const onSearch = vi.fn();
        const view = mount(<Shell onSearch={onSearch} route={parseRoute(`${from}?theme=dark&variant=on`)} runtime={createRuntime({ test: true })} search=""><p /></Shell>); cleanup = view.unmount;
        location.hash = from;
        type(view.root.querySelector('input[type="search"]')!, 'sw');
        expect(location.hash).toBe('#/?theme=dark');
        expect(location.hash).not.toContain('variant=');
        expect(onSearch).toHaveBeenCalledWith('sw');
    });
    it('filters in place on a family page', () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1700 });
        const view = mount(<Shell onSearch={() => undefined} route={parseRoute('#/family/charts')} runtime={createRuntime({ test: true })} search=""><p /></Shell>); cleanup = view.unmount;
        location.hash = '#/family/charts';
        type(view.root.querySelector('input[type="search"]')!, 'sw');
        expect(location.hash).toBe('#/family/charts');
    });
});

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { readFileSync, statSync } from 'node:fs';
import type { RxWidgetInfo } from '@iobroker/types-vis-2';

import { symbolName } from './IconFilePicker';
import { buttonSample, createButtonClass, m3ColorExplicit, renderIcon, repeatTiming } from './MaterialDesignButtons';
import { VisWidget } from './widgetUtils';

function fixture<T>(value: unknown): T { return value as T; }

describe('m3ColorExplicit (M3 token precedence)', () => {
    it('treats a usable saved color as explicit', () => {
        expect(m3ColorExplicit('#ffffff')).toBe(true);
        expect(m3ColorExplicit('rgb(1,2,3)')).toBe(true);
    });
    it('treats empty, non-string, or unresolvable legacy tokens as unset', () => {
        expect(m3ColorExplicit('')).toBe(false);
        expect(m3ColorExplicit(undefined)).toBe(false);
        expect(m3ColorExplicit(123)).toBe(false);
        expect(m3ColorExplicit('#mdwTheme:vis-materialdesign.0.foo')).toBe(false);
    });
});

const definition = (kind: 'navigation' | 'state' | 'multiState' | 'addition' | 'toggle') => ({
    id: `test-${kind}`,
    name: kind,
    kind,
    layout: 'default' as const,
    label: kind,
    icon: 'plus',
});

function widget(kind: Parameters<typeof definition>[0]) {
    const setValue = vi.fn();
    const changeView = vi.fn();
    const Button = createButtonClass(definition(kind));
    const instance = fixture<{
        activate: (data: Record<string, unknown>, current: ioBroker.StateValue | undefined) => void;
        componentWillUnmount: () => void;
    }>(new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue, changeView } })));
    return { changeView, instance, setValue };
}

afterEach(() => {
    vi.useRealTimers();
});

describe('shared button actions', () => {
    it('keeps state action values typed and ignores an empty oid', () => {
        const { instance, setValue } = widget('state');
        instance.activate({ oid: 'test.0.value', value: '12.5' }, undefined);
        instance.activate({ oid: '', value: 'true' }, undefined);
        expect(setValue).toHaveBeenCalledOnce();
        expect(setValue).toHaveBeenCalledWith('test.0.value', 12.5);
    });

    // The vis-2 browser ID of a tablet, 1.2e4567, was parsed to Infinity and arrived as null.
    it('writes a numeric-looking text unchanged to a string data point', async () => {
        const setValue = vi.fn();
        const getObject = vi.fn(() => Promise.resolve({ common: { type: 'string' } }));
        const Button = createButtonClass(definition('state'));
        const instance = fixture<{ activate: (data: Record<string, unknown>, current: ioBroker.StateValue | undefined) => void }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue, socket: { getObject } } })),
        );
        instance.activate({ oid: 'google-calendar.0.draft.request', value: '1.2e4567' }, undefined);
        await new Promise(resolve => window.setTimeout(resolve, 0));
        expect(getObject).toHaveBeenCalledWith('google-calendar.0.draft.request');
        expect(setValue).toHaveBeenCalledWith('google-calendar.0.draft.request', '1.2e4567');
    });

    it('clamps additions to configured min/max values', () => {
        const { instance, setValue } = widget('addition');
        instance.activate({ oid: 'test.0.value', value: 8, minmax: '0;10' }, 5);
        instance.activate({ oid: 'test.0.value', value: -20, minmax: '0;10' }, 5);
        expect(setValue.mock.calls).toEqual([
            ['test.0.value', 10],
            ['test.0.value', 0],
        ]);
    });

    // Upstream #12: a single bound read as a minimum made "max 50" jump the state up to 50 and then
    // count on without a limit, and an empty field made 0 the minimum.
    it('reads a single bound in the direction of the step', () => {
        const { instance, setValue } = widget('addition');
        instance.activate({ oid: 'test.0.value', value: 5, minmax: '50' }, 10);
        instance.activate({ oid: 'test.0.value', value: 5, minmax: '50' }, 48);
        instance.activate({ oid: 'test.0.value', value: -1, minmax: '5' }, 10);
        instance.activate({ oid: 'test.0.value', value: -1, minmax: '5' }, 5);
        instance.activate({ oid: 'test.0.value', value: -1, minmax: '' }, 0);
        instance.activate({ oid: 'test.0.value', value: 5, minmax: '50;' }, 10);
        instance.activate({ oid: 'test.0.value', value: -1, minmax: ';5' }, 10);
        expect(setValue.mock.calls).toEqual([
            ['test.0.value', 15],
            ['test.0.value', 50],
            ['test.0.value', 9],
            ['test.0.value', 5],
            ['test.0.value', -1],
            ['test.0.value', 50],
            ['test.0.value', 5],
        ]);
    });

    it('supports boolean/value toggles and honors read-only', () => {
        const { instance, setValue } = widget('toggle');
        instance.activate({ oid: 'test.0.bool' }, false);
        instance.activate({ oid: 'test.0.mode', toggleType: 'value', valueOn: '1', valueOff: '0' }, 1);
        instance.activate({ oid: 'test.0.readonly', readOnly: true }, false);
        expect(setValue.mock.calls).toEqual([
            ['test.0.bool', true],
            ['test.0.mode', 0],
        ]);
    });

    it('ignores releases without a press so a loading view writes nothing', () => {
        const { instance, setValue } = widget('toggle');
        const push = fixture<{
            press: (data: Record<string, unknown>) => void;
            release: (data: Record<string, unknown>, current: ioBroker.StateValue | undefined) => void;
            cancelPress: (data: Record<string, unknown>) => void;
        }>(instance);
        const data = { oid: 'test.0.push', pushButton: true };

        push.release(data, false);
        push.cancelPress(data);
        expect(setValue).not.toHaveBeenCalled();

        push.press(data);
        push.press(data);
        push.release(data, true);
        expect(setValue.mock.calls).toEqual([
            ['test.0.push', true],
            ['test.0.push', false],
        ]);
    });

    it('writes indexed multi-state values and cancels delayed writes on unmount', () => {
        vi.useFakeTimers();
        const { instance, setValue } = widget('multiState');
        instance.activate({
            countOids: 1,
            oid0: 'test.0.first',
            value0: 'true',
            oid1: 'test.0.second',
            value1: '7',
            delayInMs1: 50,
        }, undefined);
        expect(setValue).toHaveBeenCalledWith('test.0.first', true);
        instance.componentWillUnmount();
        vi.runAllTimers();
        expect(setValue).not.toHaveBeenCalledWith('test.0.second', 7);
    });

    it('routes navigation through VIS2 context', () => {
        const { changeView, instance } = widget('navigation');
        instance.activate({ nav_view: 'details' }, undefined);
        expect(changeView).toHaveBeenCalledWith('details');
    });

    it('takes the slider arc colors from the M3 tokens unless one is saved', () => {
        const Button = createButtonClass({ id: 'test-slider', name: 'slider', kind: 'slider', layout: 'icon', label: '', icon: 'plus' });
        const instance = fixture<{
            state: unknown;
            renderWidgetBody: (props: unknown) => React.JSX.Element;
        }>(new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn() } })));
        const render = (rxData: Record<string, unknown>): string => {
            instance.state = fixture<typeof instance.state>({ rxData, values: {} });
            return renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
        };
        const m3 = render({ oid: 'test.0.dim', designStyle: 'material3', showAlways: true });
        expect(m3).toContain('var(--md-sys-color-primary)');
        expect(m3).not.toContain('#44739e');
        expect(render({ oid: 'test.0.dim', designStyle: 'material3', showAlways: true, foregroundColor: '#00696d' })).toContain('#00696d');
        expect(render({ oid: 'test.0.dim', showAlways: true })).toContain('#44739e');
    });
});

// Upstream #159 asks for an active icon and active icon color on the state button; the shared
// button already carries both, and `isActive` makes them fire when the state equals the write value.
describe('state button active presentation (upstream #159)', () => {
    const Button = createButtonClass(definition('state'));
    const render = (rxData: Record<string, unknown>, current: ioBroker.StateValue | undefined): string => {
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn() } })),
        );
        instance.state = fixture<typeof instance.state>({ rxData, values: { 'test.0.mode.val': current } });
        return renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
    };
    const rxData = { oid: 'test.0.mode', value: '2', image: 'lightbulb-outline', imageColor: '#111111', imageTrue: 'lightbulb', imageTrueColor: '#00696d', colorBgTrue: '#eeeeee' };

    it('swaps icon, icon color and background while the state holds the write value', () => {
        const active = render(rxData, 2);
        expect(active).toContain('mdi-lightbulb"');
        expect(active).toContain('#00696d');
        expect(active).toContain('#eeeeee');
    });

    it('keeps the inactive icon and color for any other value', () => {
        const inactive = render(rxData, 1);
        expect(inactive).toContain('mdi-lightbulb-outline');
        expect(inactive).toContain('#111111');
        expect(inactive).not.toContain('#00696d');
    });
});

describe('button icon when the image field is empty', () => {
    const render = (layout: 'default' | 'vertical' | 'icon', rxData: Record<string, unknown>, current?: ioBroker.StateValue): string => {
        const Button = createButtonClass({ ...definition('state'), layout });
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn() } })),
        );
        instance.state = fixture<typeof instance.state>({ rxData: { oid: 'test.0.v', value: '1', buttontext: 'Scene', ...rxData }, values: { 'test.0.v.val': current } });
        return renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
    };

    it('shows the default icon for a widget saved without the image key', () => {
        expect(render('default', {})).toContain('mdi-plus');
        expect(render('vertical', {})).toContain('mdi-plus');
    });

    it('shows no icon on a text button whose image field was emptied', () => {
        for (const image of ['', null, 'null', '   ']) {
            expect(render('default', { image })).not.toContain('class="mdi ');
            expect(render('vertical', { image })).not.toContain('class="mdi ');
            expect(render('default', { image })).toContain('Scene');
        }
    });

    it('keeps the default icon on an icon button, which has nothing else to show', () => {
        for (const image of ['', null, 'null', '   ']) expect(render('icon', { image })).toContain('mdi-plus');
    });

    it('still shows the on icon of a button without an off icon', () => {
        expect(render('default', { image: '', imageTrue: 'check' }, 1)).toContain('mdi-check');
        expect(render('default', { image: '', imageTrue: 'check' }, 2)).not.toContain('class="mdi ');
    });

    it('falls back to the off icon while on when the on icon is empty', () => {
        for (const imageTrue of ['', null, 'null', '   ']) expect(render('default', { image: 'lightbulb', imageTrue }, 1)).toContain('mdi-lightbulb"');
    });
});

describe('Material Symbols as a second icon source', () => {
    const html = (value: string): string => renderToStaticMarkup(renderIcon(value, '#000', 24));

    it('renders an `ms-` value as a ligature, not as an MDI class', () => {
        expect(html('ms-light_mode')).toContain('class="mdw-symbol"');
        expect(html('ms-light_mode')).toContain('>light_mode<');
        expect(html('ms-light_mode')).not.toContain('mdi-');
    });

    it('leaves every other value kind on its old path', () => {
        expect(html('weather-sunny')).toContain('class="mdi mdi-weather-sunny"');
        expect(html('mdi-weather-sunny')).toContain('class="mdi mdi-weather-sunny"');
        expect(html('/icons/lamp.png')).toContain('<img');
        expect(symbolName('weather-sunny')).toBeNull();
        expect(symbolName('ms-')).toBe('');
    });

    it('carries no MDI name that the `ms-` prefix would shadow', () => {
        const mdi = readFileSync('src-widgets-ts/src/mdi-font.css', 'utf8');
        expect(mdi).not.toMatch(/\.mdi-ms-[a-z0-9-]+::before/);
    });

    it('ships one static face below the MDI font, and every offered name in it', () => {
        const css = readFileSync('src-widgets-ts/src/material-symbols.css', 'utf8');
        const file = css.match(/url\('\.\.\/img\/([^']+)'\)/)?.[1];
        expect(file).toBe('material-symbols-outlined.woff2');
        // A ligature source with `liga` off renders its own name as text; `swap` shows that text
        // while the face loads. Both are silent, and both look like a broken icon.
        expect(css).toContain("font-feature-settings: 'liga'");
        expect(css).toContain('font-display: block');
        // The 2025 variable face is 487,736 B. Phase 9.3 accepted Symbols on the measurement that
        // the pinned static instance stays UNDER the MDI font it sits next to.
        const symbols = statSync(`src-widgets-ts/static/img/${file}`).size;
        expect(symbols).toBeLessThan(statSync('src-widgets-ts/static/img/materialdesignicons-webfont.woff2').size);

        const names = JSON.parse(readFileSync('src-widgets-ts/src/generated/materialSymbolsNames.json', 'utf8')) as string[];
        expect(names.length).toBeGreaterThan(3000);
        // Anything outside the ligature alphabet cannot resolve to a glyph, and a name carrying the
        // prefix would round-trip through symbolName() as a different icon.
        expect(names.filter(name => !/^[a-z0-9_]+$/.test(name))).toEqual([]);
    });
});

// VIS2 clips a widget at its box, so a shadow drawn on the box edge is invisible.
describe('elevated button shadow room', () => {
    const Button = createButtonClass(definition('state'));
    const render = (rxData: Record<string, unknown>): string => {
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn() } })),
        );
        instance.state = fixture<typeof instance.state>({ rxData, values: {} });
        return renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
    };
    it('insets only the variants carrying a shadow', () => {
        expect(render({ designStyle: 'material3', md3ButtonVariant: 'elevated' })).toContain('padding:4px');
        expect(render({ designStyle: 'material3', md3ButtonVariant: 'filled' })).toContain('padding:0');
        expect(render({ designStyle: 'material3', md3ButtonVariant: 'elevated', buttonStyle: 'raised' })).toContain('padding:4px');
    });

    // The shadow is the only thing telling `raised` and `unelevated` apart; without it the two
    // legacy styles rendered identically.
    it('elevates the legacy raised style and leaves unelevated flat', () => {
        expect(render({ buttonStyle: 'raised' })).toContain('box-shadow:0 3px');
        expect(render({})).toContain('box-shadow:0 3px');
        expect(render({ buttonStyle: 'unelevated' })).not.toContain('box-shadow:');
        expect(render({ buttonStyle: 'unelevated' })).toContain('padding:0');
    });
});

// Upstream #11: a navigation button reads no object, so every "true" option stayed dead until the
// target view itself became the active state.
describe('navigation button active presentation (upstream #11)', () => {
    const Button = createButtonClass(definition('navigation'));
    const render = (activeView: string): string => {
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn(), activeView } })),
        );
        instance.state = fixture<typeof instance.state>({
            rxData: { nav_view: 'details', buttontext: 'Seite', labelTrue: 'Seite aktiv', labelColorTrue: '#7c0409', colorBgTrue: '#eeeeee', image: 'lightbulb-outline', imageTrue: 'lightbulb', imageTrueColor: '#00696d' },
            values: {},
        });
        return renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
    };

    it('shows the true label, color, background and icon on its own view', () => {
        const active = render('details');
        expect(active).toContain('Seite aktiv');
        expect(active).toContain('#7c0409');
        expect(active).toContain('#eeeeee');
        expect(active).toContain('mdi-lightbulb"');
    });

    it('stays inactive on any other view', () => {
        const inactive = render('overview');
        expect(inactive).toContain('>Seite<');
        expect(inactive).not.toContain('#7c0409');
        expect(inactive).toContain('mdi-lightbulb-outline');
    });
});

describe('repeat while held (upstream #57)', () => {
    type Press = { press: (d: Record<string, unknown>) => void; release: (d: Record<string, unknown>, current: unknown) => void; cancelPress: (d: Record<string, unknown>) => void; componentWillUnmount: () => void };
    const held = (kind: 'state' | 'addition', rxData: Record<string, unknown>, value: unknown = 0, editMode = false) => {
        vi.useFakeTimers();
        const setValue = vi.fn();
        const Button = createButtonClass(definition(kind));
        const button = new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue }, editMode }));
        const data = { oid: 'test.0.v', repeatOnHold: true, ...rxData };
        button.state = fixture<typeof button.state>({ rxData: data, data, values: { 'test.0.v.val': value } });
        return { setValue, data, api: fixture<Press>(button) };
    };

    it('a short press acts once, as without the option', () => {
        const { setValue, data, api } = held('state', { value: 'up' });
        api.press(data);
        vi.advanceTimersByTime(499);
        api.release(data, 0);
        vi.advanceTimersByTime(5000);
        expect(setValue.mock.calls).toEqual([['test.0.v', 'up']]);
    });

    it('holding repeats after the delay at the interval, and the release adds nothing', () => {
        const { setValue, data, api } = held('state', { value: 'up', repeatDelay: 500, repeatInterval: 200 });
        api.press(data);
        vi.advanceTimersByTime(500);
        expect(setValue).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(600);
        expect(setValue).toHaveBeenCalledTimes(4);
        api.release(data, 0);
        vi.advanceTimersByTime(5000);
        expect(setValue).toHaveBeenCalledTimes(4);
    });

    it('an addition counts on from its own writes and stops at the limit', () => {
        const { setValue, data, api } = held('addition', { value: 2, minmax: '0;7', repeatDelay: 0, repeatInterval: 100 }, 1);
        api.press(data);
        vi.advanceTimersByTime(450);
        api.release(data, 1);
        expect(setValue.mock.calls.map(call => call[1])).toEqual([3, 5, 7, 7, 7]);
    });

    it.each([['cancelPress'], ['componentWillUnmount']] as const)('%s stops the repeat', method => {
        const { setValue, data, api } = held('state', { value: 1, repeatDelay: 100, repeatInterval: 100 });
        api.press(data);
        vi.advanceTimersByTime(150);
        if (method === 'cancelPress') api.cancelPress(data); else api.componentWillUnmount();
        vi.advanceTimersByTime(5000);
        expect(setValue).toHaveBeenCalledTimes(1);
    });

    describe('a release that lands elsewhere', () => {
        const visibility = (state: DocumentVisibilityState): void => {
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
            document.dispatchEvent(new Event('visibilitychange'));
        };
        afterEach(() => { Reflect.deleteProperty(document, 'visibilityState'); });

        it.each([
            ['the window loses the focus', () => window.dispatchEvent(new Event('blur'))],
            ['the page is hidden', () => visibility('hidden')],
        ])('stops the repeat when %s, and the late release writes nothing', (_name, interrupt) => {
            const { setValue, data, api } = held('state', { value: 1, repeatDelay: 100, repeatInterval: 100 });
            fixture<{ setState: unknown }>(api).setState = vi.fn();
            api.press(data);
            vi.advanceTimersByTime(150);
            interrupt();
            vi.advanceTimersByTime(5000);
            api.release(data, 0);
            expect(setValue).toHaveBeenCalledTimes(1);
        });

        it('stops the repeat when the button loses the focus (Tab while a key is held)', () => {
            const { setValue, data, api } = held('state', { value: 1, repeatDelay: 0, repeatInterval: 100 });
            fixture<{ setState: unknown }>(api).setState = vi.fn();
            api.press(data);
            vi.advanceTimersByTime(50);
            fixture<{ interruptPress: (d: Record<string, unknown>) => void }>(api).interruptPress(data);
            vi.advanceTimersByTime(5000);
            expect(setValue).toHaveBeenCalledTimes(1);
        });

        it('keeps repeating when the page becomes visible, which is no interruption', () => {
            const { setValue, data, api } = held('state', { value: 1, repeatDelay: 0, repeatInterval: 100 });
            api.press(data);
            visibility('visible');
            vi.advanceTimersByTime(250);
            api.release(data, 0);
            expect(setValue).toHaveBeenCalledTimes(3);
        });

        it('ignores a window blur after the release: the listener is gone with the press', () => {
            const { setValue, data, api } = held('state', { value: 1 });
            const cancel = vi.spyOn(fixture<{ cancelPress: () => void }>(api), 'cancelPress');
            api.press(data);
            api.release(data, 0);
            window.dispatchEvent(new Event('blur'));
            expect(cancel).not.toHaveBeenCalled();
            expect(setValue).toHaveBeenCalledTimes(1);
        });

        it('switches a held push toggle off once when the window loses the focus', () => {
            vi.useFakeTimers();
            const setValue = vi.fn();
            const Button = createButtonClass(definition('toggle'));
            const button = new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue } }));
            const data = { oid: 'test.0.v', pushButton: true };
            button.state = fixture<typeof button.state>({ rxData: data, data, values: {} });
            fixture<{ setState: unknown }>(button).setState = vi.fn();
            fixture<Press>(button).press(data);
            window.dispatchEvent(new Event('blur'));
            window.dispatchEvent(new Event('blur'));
            fixture<Press>(button).release(data, true);
            expect(setValue.mock.calls).toEqual([['test.0.v', true], ['test.0.v', false]]);
        });
    });

    it.each([
        ['option off', { repeatOnHold: false }, false],
        ['locked', { lockEnabled: true }, false],
        ['editor', {}, true],
    ])('does not repeat when %s', (_name, extra, editMode) => {
        const { setValue, data, api } = held('state', { value: 1, ...extra }, 0, editMode);
        api.press(data);
        vi.advanceTimersByTime(5000);
        expect(setValue).not.toHaveBeenCalled();
    });

    it.each([
        [{}, 500, 200],
        [{ repeatDelay: '', repeatInterval: '' }, 500, 200],
        [{ repeatDelay: 'abc', repeatInterval: Number.NaN }, 500, 200],
        [{ repeatDelay: -5, repeatInterval: 0 }, 0, 50],
        [{ repeatDelay: 99_999, repeatInterval: 99_999 }, 10_000, 10_000],
        [{ repeatDelay: '250', repeatInterval: '75' }, 250, 75],
    ])('timing %j -> delay %d, interval %d', (data, delay, interval) => {
        expect(repeatTiming(data as Record<string, never>)).toEqual({ delay, interval });
    });

    it('offers the option only on State and Addition buttons', () => {
        const names = (kind: Parameters<typeof definition>[0]) => fixture<{ getWidgetInfo: () => { visAttrs: Array<{ fields: Array<{ name: string }> }> } }>(createButtonClass(definition(kind))).getWidgetInfo().visAttrs.flatMap(group => group.fields).map(field => field.name);
        expect(names('state')).toEqual(expect.arrayContaining(['repeatOnHold', 'repeatDelay', 'repeatInterval']));
        expect(names('addition')).toContain('repeatOnHold');
        for (const kind of ['navigation', 'multiState', 'toggle'] as const) expect(names(kind)).not.toContain('repeatOnHold');
    });
});

// VisWidget.t returns the key in unit tests, so a fallback name shows up as `ariaButton` / `ariaSlider`.
describe('button accessible name', () => {
    const kinds = ['navigation', 'link', 'state', 'multiState', 'addition', 'toggle', 'slider'] as const;
    const render = (layout: 'icon' | 'default', kind: (typeof kinds)[number], rxData: Record<string, unknown>, values: Record<string, unknown> = {}): Element => {
        const Button = createButtonClass({ id: `test-${kind}`, name: 'Internal Widget Name', kind, layout, label: '', icon: 'plus' });
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn() } })),
        );
        instance.state = fixture<typeof instance.state>({ rxData: { oid: 'test.0.x', ...rxData }, values });
        document.body.innerHTML = renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
        return document.querySelector('button')!;
    };

    describe.each(kinds)('icon layout, kind %s', kind => {
        it.each([
            ['set', 'Living room light', 'Living room light'],
            ['padded', '  Door  ', 'Door'],
            ['empty', '', 'ariaButton'],
            ['whitespace-only', '   ', 'ariaButton'],
            ['unset', undefined, 'ariaButton'],
        ])('ariaLabel %s', (_name, ariaLabel, expected) => {
            const button = render('icon', kind, { ariaLabel });
            expect(button.getAttribute('aria-label')).toBe(expected);
            if (kind === 'slider') {
                expect(document.querySelector('[role="slider"]')!.getAttribute('aria-label')).toBe(expected === 'ariaButton' ? 'ariaSlider' : expected);
            }
        });
    });

    it('never uses the internal widget name for the slider', () => {
        render('icon', 'slider', {});
        expect(document.querySelector('[role="slider"]')!.getAttribute('aria-label')).toBe('ariaSlider');
        expect(document.body.innerHTML).not.toContain('Internal Widget Name');
    });

    it('leaves a button with visible text to its content, even with ariaLabel set', () => {
        const button = render('default', 'state', { buttontext: 'Start', ariaLabel: 'Something else' });
        expect(button.hasAttribute('aria-label')).toBe(false);
        expect(button.textContent).toContain('Start');
    });

    it('treats the true label as visible text while on', () => {
        const button = render('default', 'toggle', { buttontext: '', labelTrue: 'Running', ariaLabel: 'x' }, { 'test.0.x.val': true });
        expect(button.hasAttribute('aria-label')).toBe(false);
    });

    it('falls back to ariaLabel, then ariaButton, while off with only a true label', () => {
        const rxData = { buttontext: '', labelTrue: 'Running' };
        expect(render('default', 'toggle', { ...rxData, ariaLabel: 'Pump' }).getAttribute('aria-label')).toBe('Pump');
        expect(render('default', 'toggle', rxData).getAttribute('aria-label')).toBe('ariaButton');
    });

    it('names the button by the text it shows while on with an empty true label', () => {
        const button = render('default', 'toggle', { buttontext: 'Pump', labelTrue: '', ariaLabel: 'x' }, { 'test.0.x.val': true });
        expect(button.hasAttribute('aria-label')).toBe(false);
        expect(button.textContent).toContain('Pump');
    });

    it('agrees with the rendered text for a numeric 0 as buttontext', () => {
        const button = render('default', 'state', { buttontext: 0, ariaLabel: 'Pump' });
        const shown = (button.textContent ?? '').trim() !== '';
        expect(button.hasAttribute('aria-label')).toBe(!shown);
    });

    it.each([
        ['empty', ''],
        ['unset', undefined],
        ['markup-only', '<span></span>'],
        ['nbsp-only', '&nbsp;'],
        ['blank', '   '],
    ])('falls back to ariaLabel, then ariaButton, when the text is %s', (_name, buttontext) => {
        // The definition label is empty here, so nothing else is rendered as text.
        expect(render('default', 'state', { buttontext, ariaLabel: 'Pump' }).getAttribute('aria-label')).toBe('Pump');
        expect(render('default', 'state', { buttontext }).getAttribute('aria-label')).toBe('ariaButton');
        expect(render('default', 'state', { buttontext, ariaLabel: '  ' }).getAttribute('aria-label')).toBe('ariaButton');
    });

    it('still writes its state on activation', () => {
        const { instance, setValue } = widget('state');
        instance.activate({ oid: 'test.0.value', value: '1', ariaLabel: 'Pump' }, undefined);
        expect(setValue).toHaveBeenCalledWith('test.0.value', 1);
    });
});

// Brightness only darkens: on a dark icon (the M3 light theme) the dimming was invisible.
describe('icon slider colorize', () => {
    const render = (rxData: Record<string, unknown>, current: ioBroker.StateValue | undefined, kind: 'slider' | 'state' = 'slider'): string => {
        const Button = createButtonClass({ id: `test-${kind}`, name: kind, kind, layout: 'icon', label: '', icon: 'lightbulb' });
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn() } })),
        );
        instance.state = fixture<typeof instance.state>({ rxData: { oid: 'test.0.dim', colorize: true, showAlways: true, ...rxData }, values: { 'test.0.dim.val': current } });
        return renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
    };
    // Only the span around the icon may fade: the ring and the lock badge stay fully visible.
    const opacity = (html: string): number | undefined => {
        expect((html.match(/opacity:/g) ?? []).length).toBeLessThanOrEqual(1);
        const match = /display:inline-flex;opacity:([\d.]+)"><span class="mdi mdi-lightbulb"/.exec(html);
        if (!match && html.includes('opacity:')) throw new Error('opacity is not on the icon span');
        return match ? Number(match[1]) : undefined;
    };

    it('fades the icon instead of darkening it, so it shows on dark and light icons alike', () => {
        const html = render({}, 0);
        expect(html).not.toContain('brightness(');
        expect(opacity(html)).toBe(0.5);
    });

    it('runs from 1 - factor at the minimum to full at the maximum', () => {
        expect(opacity(render({ colorizeFactor: 0.6 }, 0))).toBeCloseTo(0.4);
        expect(opacity(render({ colorizeFactor: 0.6 }, 50))).toBeCloseTo(0.7);
        expect(opacity(render({ colorizeFactor: 0.6 }, 100))).toBe(1);
        expect(opacity(render({ colorizeFactor: 0.6 }, 250))).toBe(1);
        expect(opacity(render({ colorizeFactor: 0.6 }, -20))).toBeCloseTo(0.4);
    });

    it('never fades the icon below 20 %, so a large factor does not leave an empty button', () => {
        expect(opacity(render({ colorizeFactor: 1 }, 0))).toBeCloseTo(0.2);
        expect(opacity(render({ colorizeFactor: 3 }, 0))).toBeCloseTo(0.2);
        expect(opacity(render({ colorizeFactor: 1 }, 100))).toBe(1);
    });

    it('clamps a negative factor and ignores an empty one', () => {
        expect(opacity(render({ colorizeFactor: -1 }, 0))).toBe(1);
        expect(opacity(render({ colorizeFactor: '' }, 0))).toBe(0.5);
        expect(opacity(render({ colorizeFactor: 'abc' }, 0))).toBe(0.5);
    });

    it('stays at the floor of the factor when minimum and maximum are equal', () => {
        expect(opacity(render({ valueOff: 50, valueOn: 50 }, 50))).toBe(0.5);
    });

    it('leaves the icon untouched without colorize or on a button that is no slider', () => {
        expect(opacity(render({ colorize: false }, 0))).toBeUndefined();
        expect(opacity(render({}, 0, 'state'))).toBeUndefined();
    });
});

describe('icon slider diameter', () => {
    const Slider = createButtonClass({ id: 'test-slider', name: 'slider', kind: 'slider', layout: 'icon', label: '', icon: 'lightbulb' });
    const ring = (rxData: Record<string, unknown>): number => {
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Slider(fixture<ConstructorParameters<typeof Slider>[0]>({ context: { setValue: vi.fn() } })),
        );
        instance.state = fixture<typeof instance.state>({ rxData: { oid: 'test.0.dim', showAlways: true, ...rxData }, values: {} });
        const match = /<svg[^>]*width="(\d+)"/.exec(renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({}))));
        return Number(match?.[1]);
    };

    it('inserts a diameter the ring can actually have (48 to 160 px)', () => {
        const info = fixture<{ getWidgetInfo(): { visAttrs?: Array<{ fields: Array<{ name: string; default?: unknown }> }> } }>(Slider).getWidgetInfo();
        const diameter = (info.visAttrs ?? []).flatMap(group => group.fields).find(field => field.name === 'sliderWidth');
        expect(diameter?.default).toBe(48);
        expect(ring({ sliderWidth: diameter?.default })).toBe(48);
    });

    it('keeps saved widgets as they were: the old default, values out of range and a missing value', () => {
        expect(ring({ sliderWidth: 20 })).toBe(48);
        expect(ring({ sliderWidth: 47 })).toBe(48);
        expect(ring({ sliderWidth: 100 })).toBe(100);
        expect(ring({ sliderWidth: 161 })).toBe(160);
        expect(ring({ sliderWidth: '' })).toBe(54);
        expect(ring({})).toBe(54);
    });
});

describe('label on a filled button', () => {
    type El = React.ReactElement<Record<string, unknown>>;
    const button = (rxData: Record<string, unknown>, press: { active?: boolean; hovered?: boolean } = {}, layout: 'default' | 'icon' = 'default'): React.CSSProperties => {
        const Button = createButtonClass({ ...definition('navigation'), layout });
        const instance = new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: {} }));
        instance.state = fixture<typeof instance.state>({ rxData: { buttontext: 'Go', ...rxData }, values: {}, ...press });
        const find = (node: React.ReactNode): El | undefined => {
            if (Array.isArray(node)) return node.map(find).find(Boolean);
            if (!React.isValidElement(node)) return undefined;
            const el = node as El;
            return el.type === 'button' ? el : find(el.props.children as React.ReactNode);
        };
        return find(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})))!.props.style as React.CSSProperties;
    };

    it.each([
        ['Classic default', {}, '#ffffff'],
        ['Classic light own color', { mdwButtonPrimaryColor: '#ffee00' }, '#1d1b20'],
        ['Classic dark own color', { mdwButtonPrimaryColor: '#003366' }, '#ffffff'],
        ['Classic unparseable color', { mdwButtonPrimaryColor: 'yellow' }, '#fff'],
        ['Classic explicit label color', { mdwButtonPrimaryColor: '#ffee00', mdwButtonSecondaryColor: '#ff0000' }, '#ff0000'],
        ['M3 theme fill', { designStyle: 'material3' }, undefined],
        ['M3 light own fill', { designStyle: 'material3', mdwButtonPrimaryColor: '#ffee00' }, '#1d1b20'],
        ['M3 explicit label color', { designStyle: 'material3', mdwButtonPrimaryColor: '#ffee00', mdwButtonSecondaryColor: '#ff0000' }, '#ff0000'],
    ])('%s', (_case, rxData, color) => {
        expect(button(rxData).color).toBe(color);
    });

    it('reads on the color Classic paints while pressed or hovered', () => {
        expect(button({ mdwButtonPrimaryColor: '#ffee00' }, { active: true }).color).toBe('#ffffff');
        expect(button({ mdwButtonPrimaryColor: '#003366', mdwButtonColorPress: '#ffee00' }, { hovered: true }).color).toBe('#1d1b20');
        expect(button({ designStyle: 'material3', mdwButtonPrimaryColor: '#ffee00' }, { active: true }).color).toBe('#1d1b20');
    });

    it('reads on a Classic icon button only where it has a fill', () => {
        expect(button({}, {}, 'icon').color).toBe('#44739e');
        expect(button({ mdwButtonPrimaryColor: '#003366' }, {}, 'icon').color).toBe('#ffffff');
    });

    it('falls back to the old white on a translucent fill, where the page shows through', () => {
        expect(button({ mdwButtonPrimaryColor: 'rgba(255, 255, 255, 0.15)' }).color).toBe('#fff');
    });

    it('keeps the theme color on a Classic outlined or text button', () => {
        expect(button({ buttonStyle: 'outlined', mdwButtonPrimaryColor: '#ffee00' }).color).toBe('#ffee00');
        expect(button({ buttonStyle: 'text' }).color).toBe('#44739e');
    });
});

// Material 3 told on and off apart only by a 10 % state layer over the same fill, so "on" read as a
// paler "off". Buttons that select something now take the M3 selected/unselected colors.
describe('Material 3 selected presentation', () => {
    const render = (kind: 'navigation' | 'state' | 'multiState' | 'addition' | 'toggle' | 'link' | 'slider', layout: 'default' | 'icon', rxData: Record<string, unknown>, current?: ioBroker.StateValue): HTMLButtonElement => {
        const Button = createButtonClass({ ...definition('toggle'), kind, layout });
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn(), activeView: 'details' } })),
        );
        instance.state = fixture<typeof instance.state>({ rxData, values: { 'test.0.x.val': current } });
        const host = document.createElement('div');
        host.innerHTML = renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
        return host.querySelector('button')!;
    };
    const m3 = { designStyle: 'material3', oid: 'test.0.x' };

    it.each([['toggle', 'default'], ['toggle', 'icon'], ['multiState', 'default'], ['multiState', 'icon'], ['navigation', 'default']] as const)('marks a Material 3 %s button (%s) as selectable', (kind, layout) => {
        expect(render(kind, layout, m3).classList).toContain('mdw-md3-selectable');
    });
    it.each([['state', 'default'], ['state', 'icon'], ['addition', 'default'], ['link', 'default'], ['slider', 'icon']] as const)('leaves a %s button (%s) an action button', (kind, layout) => {
        expect(render(kind, layout, m3).classList).not.toContain('mdw-md3-selectable');
    });
    it('keeps Classic untouched', () => {
        expect(render('toggle', 'default', { oid: 'test.0.x' }).classList).not.toContain('mdw-md3-selectable');
    });
    it('reports on and off in aria-pressed, which the selected colors key on', () => {
        expect(render('toggle', 'default', m3, true).getAttribute('aria-pressed')).toBe('true');
        expect(render('toggle', 'default', m3, false).getAttribute('aria-pressed')).toBe('false');
        expect(render('navigation', 'default', { designStyle: 'material3', nav_view: 'details' }).getAttribute('aria-pressed')).toBe('true');
    });
    it('lets an explicit off color win over the unselected token', () => {
        expect(render('toggle', 'default', { ...m3, colorBgFalse: '#123456' }, false).getAttribute('style')).toContain('background:#123456');
    });

    describe('stylesheet', () => {
        // jsdom resolves neither var() nor the background shorthand in getComputedStyle, so the cascade
        // is evaluated here: matching rules by specificity, then source order. Pseudo-elements and
        // @media blocks are left out; they do not set the fill.
        const source = readFileSync('src-widgets-ts/src/material3-components.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        let flat = '';
        for (let i = 0, depth = 0, inMedia = false; i < source.length; i++) {
            if (!inMedia && source.startsWith('@media', i)) inMedia = true;
            if (source[i] === '{') depth++;
            if (!inMedia) flat += source[i];
            if (source[i] === '}' && --depth === 0) inMedia = false;
        }
        const rules = [...flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body], order) => ({
            selectors: selectors.split(',').map(s => s.trim()).filter(s => s && !s.includes('::')),
            declarations: Object.fromEntries([...body.matchAll(/([a-z-]+)\s*:\s*([^;]+);/g)].map(([, prop, value]) => [prop, value.trim()])),
            order,
        }));
        const specificity = (selector: string): number => (selector.match(/[.[:]/g) ?? []).length;
        const paint = (classes: string, pressed: boolean): { background?: string; color?: string } => {
            const host = document.createElement('div');
            host.innerHTML = `<div class="materialdesign-widget mdw-style-material3"><button class="${classes} mdw-state-layer mdw-md3-selectable" aria-pressed="${pressed}"></button></div>`;
            document.body.appendChild(host);
            const button = host.querySelector('button')!;
            const matched = rules.flatMap(rule => rule.selectors.filter(s => button.matches(s)).map(s => ({ weight: specificity(s), order: rule.order, declarations: rule.declarations })));
            matched.sort((x, y) => x.weight - y.weight || x.order - y.order);
            const result: Record<string, string> = Object.assign({}, ...matched.map(m => m.declarations));
            host.remove();
            return { background: result.background, color: result.color };
        };
        const token = (name: string): string => `var(--md-sys-color-${name})`;

        it.each([
            ['mdw-md3-button mdw-md3-button--filled', 'surface-container', 'on-surface-variant', 'primary', 'on-primary'],
            ['mdw-md3-button mdw-md3-button--tonal', 'surface-container-high', 'on-surface-variant', 'secondary-container', 'on-secondary-container'],
            ['mdw-md3-button mdw-md3-button--elevated', 'surface-container-low', 'primary', 'primary', 'on-primary'],
            ['mdw-md3-button mdw-md3-button--outlined', 'transparent', 'primary', 'secondary-container', 'on-secondary-container'],
            ['mdw-md3-button mdw-md3-button--text', 'transparent', 'primary', 'secondary-container', 'on-secondary-container'],
            ['mdw-md3-icon-button mdw-md3-icon-button--standard', 'transparent', 'on-surface-variant', 'transparent', 'primary'],
            ['mdw-md3-icon-button mdw-md3-icon-button--filled', 'surface-container-high', 'primary', 'primary', 'on-primary'],
            ['mdw-md3-icon-button mdw-md3-icon-button--tonal', 'surface-container-high', 'on-surface-variant', 'secondary-container', 'on-secondary-container'],
            ['mdw-md3-icon-button mdw-md3-icon-button--outlined', 'transparent', 'on-surface-variant', 'secondary-container', 'on-secondary-container'],
        ])('%s: off and on differ by fill and ink', (classes, offBg, offInk, onBg, onInk) => {
            const value = (name: string): string => (name === 'transparent' ? 'transparent' : token(name));
            expect(paint(classes, false)).toEqual({ background: value(offBg), color: value(offInk) });
            expect(paint(classes, true)).toEqual({ background: value(onBg), color: value(onInk) });
        });
    });
});

// State Multi read `data.oid`, which it does not have, so it was never active and every "true"
// option (background, label, icon) was dead. It is active while each of its data points holds the
// value it writes.
describe('state multi active presentation', () => {
    const Button = createButtonClass(definition('multiState'));
    const render = (values: Record<string, ioBroker.StateValue | undefined>, rxData: Record<string, unknown> = {}): HTMLButtonElement => {
        const instance = fixture<{ state: unknown; renderWidgetBody: (props: unknown) => React.JSX.Element }>(
            new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: { setValue: vi.fn() } })),
        );
        const data = { countOids: 2, oid0: 'test.0.mode', value0: '1', oid1: 'test.0.fan', value1: 'true', buttontext: 'Comfort', colorBgTrue: '#00696d', ...rxData };
        instance.state = fixture<typeof instance.state>({ rxData: data, values: Object.fromEntries(Object.entries(values).map(([id, val]) => [`${id}.val`, val])) });
        const host = document.createElement('div');
        host.innerHTML = renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<typeof instance.renderWidgetBody>[0]>({})));
        return host.querySelector('button')!;
    };

    it('is active while every data point holds its value', () => {
        const button = render({ 'test.0.mode': 1, 'test.0.fan': true });
        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.getAttribute('style')).toContain('#00696d');
    });
    it('is inactive as soon as one data point differs or is unknown', () => {
        expect(render({ 'test.0.mode': 1, 'test.0.fan': false }).getAttribute('aria-pressed')).toBe('false');
        expect(render({ 'test.0.mode': 2, 'test.0.fan': true }).getAttribute('aria-pressed')).toBe('false');
        expect(render({ 'test.0.mode': 1 }).getAttribute('aria-pressed')).toBe('false');
    });
    it('skips empty rows and is never active without a data point', () => {
        expect(render({ 'test.0.mode': 1 }, { oid1: '' }).getAttribute('aria-pressed')).toBe('true');
        expect(render({}, { oid0: '', oid1: '' }).getAttribute('aria-pressed')).toBe('false');
    });
});

describe('button preset preview', () => {
    const preview = (rxData: Record<string, unknown>, values: Record<string, string | number | boolean | null> = {}): string => {
        const Button = createButtonClass({ id: 'test-preview', name: 'preview', kind: 'state', layout: 'default', label: 'state', icon: 'pencil' });
        const instance = fixture<{ state: unknown; renderPreview: (values: Record<string, string | number | boolean | null>) => React.JSX.Element }>(new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: {} })));
        instance.state = { rxData, values: {} };
        return renderToStaticMarkup(instance.renderPreview(values));
    };
    const sampleText = (): string => VisWidget.t(String(buttonSample.data.buttontext));

    it('shows the sample text in a button without text', () => {
        expect(preview({})).toContain(sampleText());
    });

    it('keeps the text the user wrote', () => {
        const html = preview({ buttontext: 'Rollo' });
        expect(html).toContain('Rollo');
        expect(html).not.toContain(sampleText());
    });

    // An emptied image field is a text-only button; a sample icon would show a look it does not have.
    it('leaves an emptied icon empty', () => {
        expect(preview({ image: '' })).not.toContain('mdi-');
    });

    it('draws the preset values over the widget data', () => {
        expect(preview({ designStyle: 'material3', md3ButtonVariant: 'filled' }, { md3ButtonVariant: 'outlined' })).toContain('mdw-md3-button--outlined');
    });

    it('drops a key the preset sets to null', () => {
        expect(preview({ designStyle: 'material3', md3ButtonVariant: 'tonal' }, { md3ButtonVariant: null })).toContain('mdw-md3-button--filled');
    });
});

describe('icon button preset preview', () => {
    const preview = (kind: 'state' | 'slider', rxData: Record<string, unknown>, values: Record<string, string | number | boolean | null> = {}, states: Record<string, unknown> = {}): string => {
        const Button = createButtonClass({ id: `test-icon-preview-${kind}`, name: 'preview', kind, layout: 'icon', label: kind, icon: 'gauge' });
        const instance = fixture<{ state: unknown; renderPreview: (values: Record<string, string | number | boolean | null>) => React.JSX.Element }>(new Button(fixture<ConstructorParameters<typeof Button>[0]>({ context: {} })));
        instance.state = { rxData, values: states };
        return renderToStaticMarkup(instance.renderPreview(values));
    };

    // Without a datapoint the ring would sit at its minimum and show nothing of the preset.
    it('draws the slider ring at 60 % of its range while the widget has no value', () => {
        expect(preview('slider', {})).toContain('aria-valuenow="60"');
        expect(preview('slider', { valueOff: 10, valueOn: 20 })).toContain('aria-valuenow="16"');
    });

    it('keeps the slider value of the datapoint', () => {
        expect(preview('slider', { oid: 'test.0.dim' }, {}, { 'test.0.dim.val': 25 })).toContain('aria-valuenow="25"');
    });

    it('draws the preset variant', () => {
        expect(preview('state', { designStyle: 'material3' }, { md3IconButtonVariant: 'outlined' })).toContain('mdw-md3-icon-button--outlined');
    });
});

describe('button preset field', () => {
    const presetField = (layout: 'default' | 'vertical' | 'icon', kind: 'toggle' | 'slider' = 'toggle') => {
        const Button = fixture<{ getWidgetInfo: () => RxWidgetInfo }>(createButtonClass({ id: `test-field-${layout}-${kind}`, name: 'field', kind, layout, label: kind, icon: 'pencil' }));
        const common = Button.getWidgetInfo().visAttrs.find(group => group.name === 'common');
        return common?.fields.find(field => 'presets' in field) as { name?: string } | undefined;
    };

    it('puts one list on the horizontal and one on the vertical buttons', () => {
        expect(presetField('default')?.name).toBe('presets_button');
        expect(presetField('vertical')?.name).toBe('presets_buttonVertical');
    });

    // Different field names keep a mixed selection from writing ring keys into an action icon button.
    it('gives the icon buttons one list and the icon button slider its own', () => {
        expect(presetField('icon')?.name).toBe('presets_iconButton');
        expect(presetField('icon', 'slider')?.name).toBe('presets_iconButtonSlider');
    });
});

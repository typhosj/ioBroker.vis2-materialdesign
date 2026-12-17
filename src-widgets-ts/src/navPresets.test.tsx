import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RxWidgetInfo } from '@iobroker/types-vis-2';

import MaterialDesignCalendar, { isoDate } from './MaterialDesignCalendar';
import MaterialDesignTopAppBar from './MaterialDesignTopAppBar';

const fixture = <T,>(value: unknown): T => value as T;
type Values = Record<string, string | number | boolean | null>;
type Widget = typeof MaterialDesignCalendar | typeof MaterialDesignTopAppBar;
type Previewable = Record<string, unknown> & { state: unknown; renderPreview: (values: Values) => React.JSX.Element; renderWidgetBody: (props: unknown) => React.JSX.Element };

function make(Widget: Widget, rxData: Record<string, unknown>, states: Record<string, unknown> = {}): Previewable {
    const widget = fixture<Previewable>(new Widget(fixture<ConstructorParameters<typeof Widget>[0]>({ context: {}, editMode: true })));
    widget.state = { rxData, values: states };
    return widget;
}
const preview = (Widget: Widget, rxData: Record<string, unknown>, values: Values = {}, states: Record<string, unknown> = {}): string =>
    renderToStaticMarkup(make(Widget, rxData, states).renderPreview(values));

type El = React.ReactElement<Record<string, unknown>>;
function find(node: React.ReactNode, test: (el: El) => boolean): El | undefined {
    if (Array.isArray(node)) return node.map(child => find(child, test)).find(Boolean);
    if (!React.isValidElement(node)) return undefined;
    const el = node as El;
    return test(el) ? el : find(el.props.children as React.ReactNode, test);
}
const hasRef = (node: React.ReactNode): boolean => !!find(node, el => typeof (el as unknown as { ref?: unknown }).ref === 'function' || typeof el.props.ref === 'function');

const presetField = (Widget: { getWidgetInfo: () => RxWidgetInfo }) =>
    Widget.getWidgetInfo().visAttrs.find(group => group.name === 'common')?.fields[0] as { name?: string } | undefined;

const SAMPLE_EVENTS = ['presetSampleEventWaste', 'presetSampleEventDoctor', 'presetSampleEventBirthday'];

afterEach(() => { vi.restoreAllMocks(); });

describe('calendar presets', () => {
    it('shows the three sample events in every view while the datapoint holds none', () => {
        for (const calendarView of ['month', 'week', 'day']) {
            const html = preview(MaterialDesignCalendar, { oid: 'test.0.cal', calendarView });
            for (const name of SAMPLE_EVENTS) expect(html, calendarView).toContain(name);
        }
    });

    it('shows its own events when the datapoint has some', () => {
        const today = isoDate(new Date());
        const html = preview(MaterialDesignCalendar, { oid: 'test.0.cal' }, {}, { 'test.0.cal.val': JSON.stringify([{ name: 'Zahnarzt', start: `${today}T10:00`, end: `${today}T11:00` }]) });
        expect(html).toContain('Zahnarzt');
        expect(html).not.toContain('presetSampleEventDoctor');
    });

    it('draws the view of the preset, not the one the user navigated to', () => {
        const widget = make(MaterialDesignCalendar, {});
        widget.view = 'day';
        expect(renderToStaticMarkup(widget.renderPreview({ calendarView: 'week' }))).toContain('v-calendar-daily');
        expect(renderToStaticMarkup(widget.renderPreview({}))).not.toContain('v-calendar-daily');
        expect(widget.view).toBe('day');
    });

    it('attaches no ref and starts no clock in the preview', () => {
        const interval = vi.spyOn(window, 'setInterval');
        const widget = make(MaterialDesignCalendar, { calendarView: 'week' });
        const element = widget.renderPreview({});
        expect(hasRef(element)).toBe(false);
        expect(interval).not.toHaveBeenCalled();
        expect(widget.clock).toBe(0);
        expect(hasRef(make(MaterialDesignCalendar, { calendarView: 'week' }).renderWidgetBody({}))).toBe(true);
    });

    it('reaches the markup with a preset', () => {
        expect(preview(MaterialDesignCalendar, {}, { controlShow: false })).not.toBe(preview(MaterialDesignCalendar, {}));
    });
});

describe('top app bar presets', () => {
    it('shows the two sample entries while no entry has a label', () => {
        const html = preview(MaterialDesignTopAppBar, {}, { drawerLayout: 'horizontal' });
        expect(html).toContain('presetSampleMenuOverview');
        expect(html).toContain('presetSampleMenuLights');
    });

    it('keeps its own entries as soon as one has a label', () => {
        const html = preview(MaterialDesignTopAppBar, { navItemCount: 2, labels0: 'Garage' }, { drawerLayout: 'horizontal' });
        expect(html).toContain('Garage');
        expect(html).not.toContain('presetSampleMenuOverview');
    });

    it('draws the compact bar', () => {
        expect(preview(MaterialDesignTopAppBar, {}, { topAppBarLayout: 'dense' })).toContain('height:48px');
    });

    it('draws the bar at rest and leaves the live widget as it was', () => {
        const widget = make(MaterialDesignTopAppBar, { navItemCount: 2, labels0: 'Garage', labels1: 'Keller' });
        const reconcile = vi.fn();
        widget.reconcile = reconcile;
        widget.open = true;
        widget.menu = 0;
        widget.slideParent = 1;
        widget.slideMove = 'forward';
        const element = widget.renderPreview({ drawerLayout: 'horizontal' });
        expect(hasRef(element)).toBe(false);
        expect(renderToStaticMarkup(element)).not.toContain('mdw-nav-');
        expect(reconcile).not.toHaveBeenCalled();
        expect([widget.open, widget.menu, widget.slideParent, widget.slideMove]).toEqual([true, 0, 1, 'forward']);
    });

    it('have their field first in the common group', () => {
        expect(presetField(MaterialDesignCalendar)?.name).toBe('presets_calendar');
        expect(presetField(MaterialDesignTopAppBar)?.name).toBe('presets_topAppBar');
    });
});

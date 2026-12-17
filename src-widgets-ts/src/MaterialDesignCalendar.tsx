import React from 'react';
import type { RxWidgetInfo } from '@iobroker/types-vis-2';
import { applyPreset, withPresets, type WidgetPreset } from './widgetPresets';
import type { PresetValues } from './previewRegistry';
import { squarePreview, RenderProps, VisWidget, createInfo, designStyle, designStyleClasses, inkOn, legacyAccent, legacyInk, m3OnColor, sizeCss, stateValue, setStateValue, formatMoment, boolValue as b, numberValue as n, textValue } from './widgetUtils';

export { formatMoment };

type Data = Record<string, unknown> & { oid?: string };
type Event = { start?: string; end?: string; name?: string; color?: string; colorText?: string; raw?: Record<string, unknown> };
// A bare `var(--token)` gets the widget's own default folded in as the CSS fallback, so a theme
// that never defines the token still paints the colour the option promised.
const s = (v: unknown, d = ''): string => {
    const value = textValue(v, d);
    return value.startsWith('var(') && value.endsWith(')') ? `${value.slice(0, -1)}, ${d})` : value;
};
const px = (v: unknown, d: number): string => sizeCss(v, d);
// toISOString() shifts to UTC and misplaces events by a day in +offset zones.
export const isoDate = (day: Date): string => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
// Day and time of an event are read off its string, so a timestamp carrying a zone (the ical adapter
// writes UTC) has to become local wall-clock time first.
export const localTimestamp = (value: unknown): string => {
    const text = s(value);
    if (!/(?:Z|[+-]\d{2}:?\d{2})$/.test(text)) return text;
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? text : `${isoDate(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};
// Rows of the ical adapter carry their own field names; they are accepted next to start/end/name.
export function calendarEvent(row: Record<string, unknown>): Event {
    const allDay = row._allDay === true;
    const stamp = (value: unknown): string => allDay ? localTimestamp(value).slice(0, 10) : localTimestamp(value);
    return { start: stamp(row.start ?? row._date), end: stamp(row.end ?? row._end), name: s(row.name ?? row.event), color: s(row.color ?? row._calColor), colorText: s(row.colorText) };
}
const events = (v: unknown): Event[] => { try { const value: unknown = JSON.parse(s(v)); return Array.isArray(value) ? value.filter(row => row && typeof row === 'object').map(row => ({ ...calendarEvent(row as Record<string, unknown>), raw: row as Record<string, unknown> })) : []; } catch { return []; } };
// A tap hands the row over unchanged, so a consumer finds its own IDs (`_IDID`, `_calId`, …) in it;
// the browser instance tells a consumer with per-browser states which browser asked. The time makes
// a second tap on the same event a new value, or an `on(id)` script with `change: "ne"` misses it.
export const eventClickValue = (instance: string, row: Record<string, unknown> | undefined, ts: number): string => JSON.stringify({ instance, ts, event: row ?? {} });
const visInstance = (): string => { const instance = (window as unknown as { vis?: { instance?: unknown } }).vis?.instance; return typeof instance === 'string' ? instance : ''; };
export const eventMinutes = (value: unknown, fallback = 0): number => {
    const match = s(value).match(/(?:T|\s)(\d{1,2}):(\d{2})/);
    return match ? Math.min(1439, Number(match[1]) * 60 + Number(match[2])) : fallback;
};
export function calendarGridStart(reference: Date, view: string, firstWeekday: number): Date {
    const start = new Date(reference);
    start.setHours(0, 0, 0, 0);
    if (view === 'month') {
        start.setDate(1);
        start.setDate(1 - ((start.getDay() - firstWeekday + 7) % 7));
    } else if (view === 'week') {
        start.setDate(start.getDate() - ((start.getDay() - firstWeekday + 7) % 7));
    }
    return start;
}
export function calendarDayCount(reference: Date, view: string, firstWeekday: number): number {
    if (view === 'month') {
        const lastDay = new Date(reference.getFullYear(), reference.getMonth() + 1, 0);
        const leadingDays = (new Date(reference.getFullYear(), reference.getMonth(), 1).getDay() - firstWeekday + 7) % 7;
        return Math.ceil((lastDay.getDate() + leadingDays) / 7) * 7;
    }
    return view === 'week' ? 7 : 1;
}
export const calendarEventHasTime = (value: unknown): boolean => /(?:T|\s)\d{1,2}:\d{2}/.test(s(value));
// Minutes, not rows: an event is drawn where its time is, so 08:30 starts half way down the 8 o'clock
// hour instead of on the 08:00 line. Only an event without an end falls back to one interval.
// A timed event running over midnight keeps its clock times, so on every day it continues into, start
// and end belong to another day - 23:00-01:00 would otherwise be drawn at 23:00 on both days. Such a
// day gets the part of the event that falls into it. All-day rows carry no time and keep the fallback.
export function calendarEventSlot(event: Event, iso: string, firstMinute: number, endMinute: number, intervalMinutes: number): { start: number; finish: number; startMinute: number } | null {
    const startMinute = eventMinutes(event.start, firstMinute);
    const timed = calendarEventHasTime(event.start);
    const from = timed && s(event.start).slice(0, 10) < iso ? 0 : startMinute;
    const finishMinute = timed && s(event.end).slice(0, 10) > iso ? endMinute : Math.max(from + 1, eventMinutes(event.end, from + intervalMinutes));
    if (finishMinute <= firstMinute || from >= endMinute) return null;
    return { start: Math.max(from, firstMinute), finish: Math.min(finishMinute, endMinute), startMinute };
}
// Events sharing a time range would cover each other, so every event gets its lane inside its overlap
// cluster: `column` splits the day into `total` columns, `stack` offsets by the lane index.
export function calendarEventLanes(slots: { start: number; finish: number }[]): { index: number; total: number }[] {
    const lanes = slots.map(() => ({ index: 0, total: 1 }));
    const order = slots.map((slot, id) => ({ end: slot.finish, id, start: slot.start })).sort((a, b) => a.start - b.start || a.end - b.end);
    let cluster: typeof order = [];
    const close = (): void => {
        const total = cluster.reduce((max, item) => Math.max(max, lanes[item.id].index + 1), 1);
        cluster.forEach(item => { lanes[item.id].total = total; });
        cluster = [];
    };
    for (const item of order) {
        if (cluster.every(other => other.end <= item.start)) close();
        const taken = new Set(cluster.filter(other => other.end > item.start).map(other => lanes[other.id].index));
        let index = 0;
        while (taken.has(index)) index++;
        lanes[item.id].index = index;
        cluster.push(item);
    }
    close();
    return lanes;
}
export const calendarEventOccursOnDate = (event: Event, date: string): boolean => {
    const start = s(event.start).slice(0, 10);
    const rawEnd = s(event.end);
    const end = (rawEnd || start).slice(0, 10);
    if (!start || start > date) return false;
    // iCalendar uses an exclusive DTEND for all-day events; the ical adapter writes that end as
    // midnight of the following day, which is the same exclusive boundary.
    return rawEnd && end > start && eventMinutes(rawEnd) === 0 ? date < end : date <= end;
};
export function formatCalendarTime(minutes: number, mode = 'locale', locale?: string): string {
    const normalized = ((Math.floor(minutes) % 1440) + 1440) % 1440;
    const hours = Math.floor(normalized / 60);
    const mins = normalized % 60;
    if (mode === '24h') return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    if (mode === '12h') return `${hours % 12 || 12}:${String(mins).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
    // German locale: the legacy Vuetify axis format is `HH Uhr`, not Intl's `HH:MM`.
    if (locale && locale.toLowerCase().startsWith('de')) return mins === 0 ? `${String(hours).padStart(2, '0')} Uhr` : `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(2000, 0, 1, hours, mins));
}
// Month-view events prefix their start time like the legacy Vuetify event summary: minutes only when
// they are not zero.
export function formatCalendarShortTime(minutes: number, mode = 'locale', locale?: string): string {
    const normalized = ((Math.floor(minutes) % 1440) + 1440) % 1440;
    const hours = Math.floor(normalized / 60);
    const mins = normalized % 60;
    if (mode === '24h') return mins ? `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}` : String(hours).padStart(2, '0');
    if (mode === '12h') return `${hours % 12 || 12}${mins ? `:${String(mins).padStart(2, '0')}` : ''} ${hours < 12 ? 'AM' : 'PM'}`;
    return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: mins > 0 ? 'numeric' : undefined }).format(new Date(2000, 0, 1, hours, mins));
}

const attrs: RxWidgetInfo['visAttrs'] = [
    { name: 'common', fields: [{ name: 'oid', label: 'oid', type: 'id' }, { name: 'calendarView', label: 'calendarView', type: 'select', options: ['month', 'week', 'day'], default: 'month' }, { name: 'eventClickOid', label: 'eventClickOid', type: 'id' }, { name: 'vibrateOnMobilDevices', label: 'vibrateOnMobilDevices', type: 'number', default: 50 }, { name: 'clickSoundPlay', label: 'clickSoundPlay', type: 'checkbox' }, { name: 'clickSoundVolume', label: 'clickSoundVolume', type: 'slider', min: 0, max: 1, step: 0.1, default: 0.5 }] },
    { name: 'calendarLayout', label: 'group_calendarLayout', fields: [{ name: 'calendarWeekdays', label: 'calendarWeekdays', type: 'text', default: '1,2,3,4,5,6,0' }, { name: 'calendarShortWeekdays', label: 'calendarShortWeekdays', type: 'checkbox' }, { name: 'calendarBorderColor', label: 'calendarBorderColor', type: 'color' }, { name: 'calendarDayBackgroundColor', label: 'calendarDayBackgroundColor', type: 'color' }, { name: 'calendarDayBackgroundOutsideColor', label: 'calendarDayBackgroundOutsideColor', type: 'color' }] },
    { name: 'calendarHeaderLayout', label: 'group_calendarHeaderLayout', fields: [{ name: 'calendarHeaderBackground', label: 'calendarHeaderBackground', type: 'color' }, { name: 'calendarDayLabelFontSize', label: 'calendarDayLabelFontSize', type: 'number' }, { name: 'calendarDayLabelFontFamily', label: 'calendarDayLabelFontFamily', type: 'fontname' }, { name: 'calendarDayLabelFontColor', label: 'calendarDayLabelFontColor', type: 'color' }, { name: 'calendarDayLabelPreviousFontColor', label: 'calendarDayLabelPreviousFontColor', type: 'color' }, { name: 'calendarDayLabelTodayFontSize', label: 'calendarDayLabelTodayFontSize', type: 'number' }, { name: 'calendarDayLabelTodayFontFamily', label: 'calendarDayLabelTodayFontFamily', type: 'fontname' }, { name: 'calendarDayLabelTodayFontColor', label: 'calendarDayLabelTodayFontColor', type: 'color' }] },
    { name: 'calendarWeekNumbersLayout', label: 'group_calendarWeekNumbersLayout', fields: [{ name: 'calendarWeeksNumbersShow', label: 'calendarWeeksNumbersShow', type: 'checkbox', default: true }, { name: 'calendarWeeksNumbersBackground', label: 'calendarWeeksNumbersBackground', type: 'color' }, { name: 'calendarWeeksNumbersFontSize', label: 'calendarWeeksNumbersFontSize', type: 'number' }, { name: 'calendarWeeksNumbersFont', label: 'calendarWeeksNumbersFont', type: 'fontname' }, { name: 'calendarWeeksNumbersFontColor', label: 'calendarWeeksNumbersFontColor', type: 'color' }] },
    { name: 'calendarButtonsLayout', label: 'group_calendarButtonsLayout', fields: [{ name: 'calendarDayButtonMonthViewGoTo', label: 'calendarDayButtonMonthViewGoTo', type: 'select', options: ['week', 'day'], default: 'week' }, { name: 'calendarDayButtonWeekViewGoTo', label: 'calendarDayButtonWeekViewGoTo', type: 'select', options: ['month', 'day'], default: 'day' }, { name: 'calendarDayButtonDayViewGoTo', label: 'calendarDayButtonDayViewGoTo', type: 'select', options: ['month', 'week'], default: 'week' }, { name: 'calendarDayButtonRippleEffectColor', label: 'calendarDayButtonRippleEffectColor', type: 'color' }, { name: 'calendarDayButtonColor', label: 'calendarDayButtonColor', type: 'color' }, { name: 'calendarDayButtonFontSize', label: 'calendarDayButtonFontSize', type: 'number' }, { name: 'calendarDayButtonFontFamily', label: 'calendarDayButtonFontFamily', type: 'fontname' }, { name: 'calendarDayButtonFontColor', label: 'calendarDayButtonFontColor', type: 'color' }, { name: 'calendarDayButtonTodayColor', label: 'calendarDayButtonTodayColor', type: 'color' }, { name: 'calendarDayButtonTodayFontSize', label: 'calendarDayButtonTodayFontSize', type: 'number' }, { name: 'calendarDayButtonTodayFontFamily', label: 'calendarDayButtonTodayFontFamily', type: 'fontname' }, { name: 'calendarDayButtonTodayFontColor', label: 'calendarDayButtonTodayFontColor', type: 'color' }] },
    { name: 'controlLayout', label: 'group_controlLayout', fields: [{ name: 'controlShow', label: 'controlShow', type: 'checkbox', default: true }, { name: 'controlButtonLayout', label: 'controlButtonLayout', type: 'select', options: ['text', 'raised', 'unelevated', 'outlined'], default: 'text' }, { name: 'controlPosition', label: 'controlPosition', type: 'select', options: ['stretch', 'left', 'right', 'center'], default: 'stretch' }, { name: 'controlMinWidth', label: 'controlMinWidth', type: 'number' }, { name: 'controlShowLabel', label: 'controlShowLabel', type: 'checkbox', default: true }, { name: 'controlButtonColor', label: 'controlButtonColor', type: 'color' }, { name: 'controlButtonRippelEffectColor', label: 'controlButtonRippelEffectColor', type: 'color' }, { name: 'controlIconSize', label: 'controlIconSize', type: 'number' }, { name: 'controlIconColor', label: 'controlIconColor', type: 'color' }, { name: 'controlTextSize', label: 'controlTextSize', type: 'number' }, { name: 'controlTextFont', label: 'controlTextFont', type: 'fontname' }, { name: 'controlTextColor', label: 'controlTextColor', type: 'color' }] },
    { name: 'calendarTimeAxisLayout', label: 'group_calendarTimeAxisLayout', fields: [{ name: 'calendarTimeAxisStartTime', label: 'calendarTimeAxisStartTime', type: 'number', min: 0, max: 24, step: 1 }, { name: 'calendarTimeAxisEndTime', label: 'calendarTimeAxisEndTime', type: 'number', min: 1, max: 24, step: 1 }, { name: 'calendarTimeAxisIntervalMinutes', label: 'calendarTimeAxisIntervalMinutes', type: 'number' }, { name: 'calendarTimeFormat', label: 'calendarTimeFormat', type: 'select', options: ['locale', '24h', '12h'], default: 'locale' }, { name: 'calendarTimeAxisBackgroundColor', label: 'calendarTimeAxisBackgroundColor', type: 'color' }, { name: 'calendarTimeAxisWidth', label: 'calendarTimeAxisWidth', type: 'number' }, { name: 'calendarTimeAxisHeight', label: 'calendarTimeAxisHeight', type: 'number' }, { name: 'calendarTimeAxisShortIntervals', label: 'calendarTimeAxisShortIntervals', type: 'checkbox', default: true }, { name: 'calendarTimeAxisHeaderBackgroundColor', label: 'calendarTimeAxisHeaderBackgroundColor', type: 'color' }, { name: 'calendarTimeAxisFontSize', label: 'calendarTimeAxisFontSize', type: 'number' }, { name: 'calendarTimeAxisFont', label: 'calendarTimeAxisFont', type: 'fontname' }, { name: 'calendarTimeAxisFontColor', label: 'calendarTimeAxisFontColor', type: 'color' }, { name: 'calendarNowIndicatorShow', label: 'calendarNowIndicatorShow', type: 'checkbox', default: true }, { name: 'calendarNowIndicatorColor', label: 'calendarNowIndicatorColor', type: 'color' }] },
    { name: 'calendarEventLayout', label: 'group_calendarEventLayout', fields: [{ name: 'calendarEventOverlapMode', label: 'calendarEventOverlapMode', type: 'select', options: ['column', 'stack'], default: 'column' }, { name: 'calendarEventHeight', label: 'calendarEventHeight', type: 'number' }, { name: 'calendarEventFontSize', label: 'calendarEventFontSize', type: 'number' }, { name: 'calendarEventFont', label: 'calendarEventFont', type: 'fontname' }] },
    { name: 'calendarCustomFormats', label: 'group_calendarCustomFormats', fields: [{ name: 'calendarMonthViewHeaderFormat', label: 'calendarMonthViewHeaderFormat', type: 'text' }, { name: 'calendarMonthViewDayFormat', label: 'calendarMonthViewDayFormat', type: 'text' }, { name: 'calendarWeekViewHeaderFormat', label: 'calendarWeekViewHeaderFormat', type: 'text' }, { name: 'calendarWeekViewDayFormat', label: 'calendarWeekViewDayFormat', type: 'text' }, { name: 'calendarDayViewHeaderFormat', label: 'calendarDayViewHeaderFormat', type: 'text' }, { name: 'calendarDayViewDayFormat', label: 'calendarDayViewDayFormat', type: 'text' }] },
];

// Puts the current time at the top of the grid, as the legacy widget's scrollToTime did on start;
// outside the shown hours it leaves the scroll alone.
export function timeGridScrollTop(nowMinute: number, firstMinute: number, gridMinutes: number, bodyHeight: number): number | null {
    if (!(gridMinutes > 0) || !(bodyHeight > 0) || !(nowMinute >= firstMinute && nowMinute < firstMinute + gridMinutes)) return null;
    return (nowMinute - firstMinute) / gridMinutes * bodyHeight;
}

// Event rows that fit into a month cell: from the top of the first row (its margin included) down to
// the 4 px bottom padding. Unmeasured (no layout yet, or none at all) means no limit.
export function monthEventFit(cellHeight: number, rowsTop: number, rowHeight: number): number {
    if (!(cellHeight > 0) || !(rowsTop >= 0) || !(rowHeight > 0)) return Number.POSITIVE_INFINITY;
    return Math.max(0, Math.floor((cellHeight - rowsTop - 4) / rowHeight));
}

export function weekNumber(day: Date): number { const date = new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())); date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7)); const year = new Date(Date.UTC(date.getUTCFullYear(), 0, 1)); return Math.ceil((((date.getTime() - year.getTime()) / 86400000) + 1) / 7); }

const calendarPresets: WidgetPreset[] = [
    { id: 'standard', label: 'presetCalendarStandard', description: 'presetCalendarStandardDesc', values: { calendarView: null, calendarShortWeekdays: null, calendarWeeksNumbersShow: null, controlButtonLayout: null, controlShow: null } },
    { id: 'week', label: 'presetCalendarWeek', description: 'presetCalendarWeekDesc', values: { calendarView: 'week' } },
    { id: 'compact', label: 'presetCalendarCompact', description: 'presetCalendarCompactDesc', values: { calendarShortWeekdays: true, calendarWeeksNumbersShow: false } },
    { id: 'outlinedButtons', label: 'presetCalendarOutlinedButtons', description: 'presetCalendarOutlinedButtonsDesc', values: { controlButtonLayout: 'outlined' } },
    { id: 'noControls', label: 'presetCalendarNoControls', description: 'presetCalendarNoControlsDesc', values: { controlShow: false } },
];
/** Three events today: every view shows them. */
function sampleEvents(): Event[] {
    const today = isoDate(new Date());
    return events(JSON.stringify([
        { name: VisWidget.t('presetSampleEventWaste'), start: today, end: today },
        { name: VisWidget.t('presetSampleEventDoctor'), start: `${today}T09:00`, end: `${today}T10:00` },
        { name: VisWidget.t('presetSampleEventBirthday'), start: `${today}T18:00`, end: `${today}T21:00` },
    ]));
}

export default class MaterialDesignCalendar extends VisWidget {
    private date = new Date();
    private view = '';
    private touchX = 0;
    private clock = 0;
    private gridSpan = { first: 0, minutes: 0 };
    private scrollWatch: ResizeObserver | null = null;
    // Stable, so React calls it when the time grid appears and not on every render: the minute clock
    // must not pull back a calendar the user scrolled. offsetHeight, not getBoundingClientRect: the
    // editor zoom scales the box, scrollTop is not scaled.
    // The grid can still change size after it appears: mounted hidden (a closed dialog, a view kept in
    // the background) it has no height yet, and the widget can be resized. It is followed until the
    // user scrolls it.
    // The container opts out of scroll anchoring: the browser would otherwise shift the position by
    // however much the sticky header grows once its font arrives, and hide the current time under it.
    private readonly scrollToNow = (element: HTMLDivElement | null): void => {
        this.scrollWatch?.disconnect();
        this.scrollWatch = null;
        if (!element) return;
        const body = element.querySelector<HTMLElement>('.v-calendar-daily__scroll-area');
        let placed: number | null = null;
        const stop = (): void => { this.scrollWatch?.disconnect(); this.scrollWatch = null; };
        const apply = (): void => {
            if (placed !== null && element.scrollTop !== placed) { stop(); return; }
            const height = body?.offsetHeight ?? 0;
            if (!(height > 0)) return;
            const now = new Date();
            const top = timeGridScrollTop(now.getHours() * 60 + now.getMinutes(), this.gridSpan.first, this.gridSpan.minutes, height);
            if (top === null) { stop(); return; }
            element.scrollTop = top;
            placed = element.scrollTop;
        };
        apply();
        if (!body || (placed === null && (body.offsetHeight ?? 0) > 0) || typeof ResizeObserver === 'undefined') return;
        this.scrollWatch = new ResizeObserver(apply);
        this.scrollWatch.observe(body);
        this.scrollWatch.observe(element);
    };
    // How many events a month cell shows before the rest goes into a "N more" row, as Vuetify did.
    private monthFit = Number.POSITIVE_INFINITY;
    private monthGrid: HTMLDivElement | null = null;
    private monthWatch: ResizeObserver | null = null;
    private monthRow = 0;
    private readonly monthGridRef = (element: HTMLDivElement | null): void => {
        this.monthWatch?.disconnect();
        this.monthWatch = null;
        this.monthGrid = element;
        if (!element) { this.monthFit = Number.POSITIVE_INFINITY; return; }
        this.measureMonth();
        if (typeof ResizeObserver === 'undefined') return;
        this.monthWatch = new ResizeObserver(() => this.measureMonth());
        this.monthWatch.observe(element);
    };
    // Cells share the grid rows equally, so any cell with a row stands for all. The rows' top is read off
    // the first row (the day number sits on a line that can be taller than its button), and the row
    // height only off a real event, remembered while all of them are folded away: measured on the
    // "more" row it could differ and make the count swing back and forth. Showing fewer events does not
    // change a cell's size, so the next measure finds the same count and the update loop ends.
    private measureMonth(): void {
        const row = this.monthGrid?.querySelector<HTMLElement>('.materialdesign-calendar-day > .v-event, .materialdesign-calendar-day > .v-event-more');
        const event = this.monthGrid?.querySelector<HTMLElement>('.materialdesign-calendar-day > .v-event');
        if (event?.offsetHeight) this.monthRow = event.offsetHeight + 2;
        const fit = row?.parentElement ? monthEventFit(row.parentElement.clientHeight, row.offsetTop - 2, this.monthRow || row.offsetHeight + 2) : Number.POSITIVE_INFINITY;
        if (fit !== this.monthFit) { this.monthFit = fit; this.forceUpdate(); }
    }
    componentDidUpdate(prevProps: typeof this.props, prevState: typeof this.state): void {
        super.componentDidUpdate?.(prevProps, prevState);
        this.measureMonth();
    }
    static getWidgetInfo(): RxWidgetInfo { return { ...withPresets(createInfo('tplVis2-materialdesign-Calendar', 'Calendar', attrs, ['calendarHeaderLayout', 'calendarWeekNumbersLayout', 'calendarButtonsLayout', 'controlLayout', 'calendarTimeAxisLayout', 'calendarCustomFormats']), calendarPresets, { data: {}, value: sampleEvents }, 'calendar'), visPrev: squarePreview('F00ED'), visDefaultStyle: { width: 500, height: 300 } }; }
    getWidgetInfo(): RxWidgetInfo { return MaterialDesignCalendar.getWidgetInfo(); }
    // The minute clock exists for the now line. A month view has none, and the indicator can be
    // switched off — no reason to re-render every widget on the page once a minute for nothing.
    private syncClock(needed: boolean): void {
        if (needed && !this.clock) this.clock = window.setInterval(() => this.forceUpdate(), 60000);
        if (!needed && this.clock) { window.clearInterval(this.clock); this.clock = 0; }
    }
    componentWillUnmount(): void { if (this.clock) window.clearInterval(this.clock); super.componentWillUnmount(); }
    private feedback(d: Data): void { if (n(d.vibrateOnMobilDevices, 50) > 0) navigator.vibrate?.(n(d.vibrateOnMobilDevices, 50)); if (b(d.clickSoundPlay)) { const audio = new Audio('widgets/vis2-materialdesign/materialdesign-widgets-click-sound.mp3'); audio.volume = Math.max(0, Math.min(1, n(d.clickSoundVolume, 0.5))); void audio.play().catch(() => undefined); } }
    // Without an object ID an event stays what it was: a label, no button, no tab stop.
    private eventActions(d: Data, event: Event): React.HTMLAttributes<HTMLDivElement> {
        const oid = s(d.eventClickOid).trim();
        if (!oid) return {};
        const press = (): void => { this.feedback(d); setStateValue(this.props, oid, eventClickValue(visInstance(), event.raw, Date.now())); };
        return { role: 'button', tabIndex: 0, onClick: press, onKeyDown: keyEvent => { if (keyEvent.key === 'Enter' || keyEvent.key === ' ') { keyEvent.preventDefault(); press(); } } };
    }
    renderWidgetBody(props: RenderProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData as unknown as Data;
        return this.renderBody(d, events(stateValue(this.state, s(d.oid))), this.date, this.view || s(d.calendarView, 'month'), true);
    }

    // The preview shows the preset's view around today, not where the user paged to.
    renderPreview(values: PresetValues): React.JSX.Element {
        const d = applyPreset(this.state.rxData as unknown as Data, values);
        const own = events(stateValue(this.state, s(d.oid)));
        return this.renderBody(d, own.length ? own : sampleEvents(), new Date(), s(d.calendarView, 'month'), false);
    }

    private renderBody(d: Data, source: Event[], date: Date, view: string, live: boolean): React.JSX.Element {
        const isDark = this.isDarkTheme();
        if (live) this.syncClock(view !== 'month' && b(d.calendarNowIndicatorShow, true));
        const weekdays = [...new Set(s(d.calendarWeekdays).split(',').filter(day => day.trim() !== '').map(Number).filter(day => Number.isInteger(day) && day >= 0 && day < 7))];
        const listed = weekdays.length ? weekdays : [1, 2, 3, 4, 5, 6, 0];
        const order = listed.map(day => (day - listed[0] + 7) % 7).sort((x, y) => x - y).map(offset => (listed[0] + offset) % 7);
        // The grid still walks whole weeks from the first listed day; the other days are left out.
        const shownDay = (day: Date): boolean => view === 'day' || order.includes(day.getDay());
        const start = calendarGridStart(date, view, order[0]);
        const dayCount = calendarDayCount(date, view, order[0]);
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const navLocale = typeof window !== 'undefined' ? window.navigator.language : undefined;
        // Weekday/month text follows the ioBroker system language, not the browser locale.
        const locale = typeof window !== 'undefined' ? ((window as unknown as { vis?: { language?: string }; systemLang?: string }).vis?.language || (window as unknown as { systemLang?: string }).systemLang || navLocale) : navLocale;
        const timeLocale = locale;
        const isM3 = designStyle(d) === 'material3';
        const m3 = (v: unknown, token: string, fb: string): string => s(v) || (isM3 ? token : fb);
        const borderColor = m3(d.calendarBorderColor, 'var(--md-sys-color-outline-variant)', isDark ? 'rgba(255, 255, 255, 0.24)' : '#e0e0e0');
        const headerBackground = m3(d.calendarHeaderBackground, 'var(--md-sys-color-surface-container-low)', isDark ? '#303030' : '#fff');
        // Left transparent the grid shows the view background through the cells, while the day numbers keep
        // the widget theme's colour - the legacy widget got this fill from the Vuetify stylesheet the port dropped.
        const dayBackground = m3(d.calendarDayBackgroundColor, 'var(--md-sys-color-surface)', isDark ? '#303030' : '#fff');
        const outsideBackground = m3(d.calendarDayBackgroundOutsideColor, 'var(--md-sys-color-surface-container-low)', isDark ? '#202020' : '#f7f7f7');
        const weekNumbersBackground = m3(d.calendarWeeksNumbersBackground, 'var(--md-sys-color-surface-container)', isDark ? '#202020' : '#f7f7f7');
        const weekNumbersColor = m3(d.calendarWeeksNumbersFontColor, 'var(--md-sys-color-on-surface-variant)', isDark ? '#FFFFFF' : '#000');
        const dayLabelColor = m3(d.calendarDayLabelFontColor, 'var(--md-sys-color-on-surface-variant)', isDark ? '#fff' : 'rgba(0,0,0,.38)');
        const dayLabelTodayColor = m3(d.calendarDayLabelTodayFontColor, 'var(--md-sys-color-primary)', legacyAccent(isDark));
        const dayButtonTodayColor = m3(d.calendarDayButtonTodayColor, 'var(--md-sys-color-primary)', '#44739e');
        const dayButtonTodayFontColor = m3(d.calendarDayButtonTodayFontColor, 'var(--md-sys-color-on-primary)', '#fff');
        const dayButtonFontColor = m3(d.calendarDayButtonFontColor, 'var(--md-sys-color-on-surface)', isDark ? '#fff' : '#000');
        const eventBackground = isM3 ? 'var(--md-sys-color-primary-container)' : '#44739e';
        const eventColor = isM3 ? 'var(--md-sys-color-on-primary-container)' : '#fff';
        // An event's background comes from the calendar source, so an unset text color is derived from it;
        // non-parseable colors keep the token pair. Classic leaves see-through colors alone: the ink would
        // be picked for a color the view behind it changes.
        const eventText = (event: { color?: unknown; colorText?: unknown }): string =>
            s(event.colorText) || (s(event.color) ? (isM3 ? m3OnColor(s(event.color)) : inkOn(s(event.color))) || eventColor : eventColor);
        const eventRadius = isM3 ? 'var(--md-sys-shape-corner-extra-small)' : undefined;
        const controlIconColor = m3(d.controlIconColor, 'var(--md-sys-color-primary)', legacyAccent(isDark));
        const controlTextColor = m3(d.controlTextColor, 'var(--md-sys-color-on-surface)', legacyInk(isDark));
        const timeAxisFontColor = m3(d.calendarTimeAxisFontColor, 'var(--md-sys-color-on-surface-variant)', isDark ? '#fff' : '#000');
        // Stepping months off a late day would skip one (Aug 31 + 1 month = Oct 1), so the reference day
        // goes to the 1st first; the month grid only reads the month anyway.
        const move = (amount: number): void => { this.date = new Date(this.date); if (view === 'month') { this.date.setDate(1); this.date.setMonth(this.date.getMonth() + amount); } else this.date.setDate(this.date.getDate() + amount * (view === 'week' ? 7 : 1)); this.forceUpdate(); };
        const setView = (next: string): void => { this.view = next; this.forceUpdate(); };
        // Inline styles cannot express `:hover`, so the hover color is written straight onto the node and
        // the untouched background is put back on leave.
        const hover = (color: unknown, base: string): { onMouseEnter: React.MouseEventHandler<HTMLElement>; onMouseLeave: React.MouseEventHandler<HTMLElement> } | undefined =>
            s(color) ? { onMouseEnter: event => { event.currentTarget.style.background = s(color); }, onMouseLeave: event => { event.currentTarget.style.background = base; } } : undefined;
        // `raised` and `unelevated` are filled buttons, `raised` additionally carries the elevation shadow.
        const controlLayout = s(d.controlButtonLayout, 'text');
        const controlFilled = controlLayout === 'raised' || controlLayout === 'unelevated';
        const controlBackground = s(d.controlButtonColor, controlFilled ? (isM3 ? 'var(--md-sys-color-secondary-container)' : isDark ? '#424242' : '#f5f5f5') : 'transparent');
        const controlStyle: React.CSSProperties = { background: controlBackground, border: controlLayout === 'outlined' ? `1px solid ${s(d.controlIconColor) || (isM3 ? 'var(--md-sys-color-outline)' : '#44739e')}` : 0, borderRadius: isM3 ? 'var(--md-sys-shape-corner-full)' : 4, boxShadow: controlLayout === 'raised' ? '0 3px 1px -2px rgba(0,0,0,.2), 0 2px 2px 0 rgba(0,0,0,.14), 0 1px 5px 0 rgba(0,0,0,.12)' : undefined, cursor: 'pointer', display: 'block', flexGrow: s(d.controlPosition, 'stretch') === 'stretch' ? 1 : undefined, height: 36, minWidth: n(d.controlMinWidth) || undefined, overflow: 'hidden', padding: '0 8px', position: 'relative' };
        const control = (name: string, symbol: string, action: () => void): React.JSX.Element => <div aria-label={VisWidget.t(`calendarControl${name}`)} className={`materialdesign-button materialdesign-vuetify-calendar-control-button${isM3 ? ' mdw-state-layer' : ''}`} key={name} onClick={() => { this.feedback(d); action(); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.feedback(d); action(); } }} role="button" style={controlStyle} tabIndex={0} {...hover(d.controlButtonRippelEffectColor, controlBackground)}><div className="materialdesign-button-body" style={{ alignItems: 'center', color: controlIconColor, display: 'flex', height: '100%', justifyContent: 'center' }}><span className={`materialdesign-vuetify-calendar-control-button-icon mdi mdi-${symbol}`} style={{ color: controlIconColor, fontSize: px(d.controlIconSize, 24), height: px(d.controlIconSize, 24), lineHeight: 1, width: px(d.controlIconSize, 24) }} />{b(d.controlShowLabel, true) ? <span className="materialdesign-vuetify-calendar-control-button-text" style={{ color: controlTextColor, fontFamily: s(d.controlTextFont, 'inherit'), fontSize: px(d.controlTextSize, 12), marginLeft: 4 }}>{VisWidget.t(`calendarControl${name}`)}</span> : null}</div></div>;
        const timeFormat = s(d.calendarTimeFormat, 'locale');
        // A short event only has room for one clipped line, so the full text goes on the element
        // itself — that is the desktop tooltip and what a screen reader announces.
        const eventTitle = (event: Event): string => `${calendarEventHasTime(event.start) ? `${formatCalendarTime(eventMinutes(event.start), timeFormat, timeLocale)} ` : ''}${s(event.name)}`;
        // Days before today keep their own label color (legacy `--vue-calendar-day-label-previous-font-color`).
        const dayNumberColor = (isToday: boolean, past: boolean): string => isToday ? dayButtonTodayFontColor : s(past ? d.calendarDayLabelPreviousFontColor : '', dayButtonFontColor);
        const cells = Array.from({ length: dayCount }, (_, index) => { const day = new Date(start); day.setDate(start.getDate() + index); if (!shownDay(day)) return null; const iso = isoDate(day); const outside = day.getMonth() !== date.getMonth(); const isToday = day.getTime() === today.getTime(); const past = day.getTime() < today.getTime(); const list = source.filter(event => calendarEventOccursOnDate(event, iso)); const next = view === 'month' ? s(d.calendarDayButtonMonthViewGoTo, 'week') : view === 'week' ? s(d.calendarDayButtonWeekViewGoTo, 'day') : s(d.calendarDayButtonDayViewGoTo, 'week'); const label = s(d.calendarMonthViewDayFormat) ? formatMoment(day, s(d.calendarMonthViewDayFormat), locale) : day.getDate() === 1 ? `${day.getDate()} ${new Intl.DateTimeFormat(locale, { month: 'short' }).format(day).replace('.', '')}` : day.getDate(); return <React.Fragment key={iso}>{b(d.calendarWeeksNumbersShow, true) && view === 'month' && index % 7 === 0 ? <div style={{ alignItems: 'center', background: weekNumbersBackground, border: `1px solid ${borderColor}`, color: weekNumbersColor, display: 'flex', fontFamily: s(d.calendarWeeksNumbersFont, 'inherit'), fontSize: px(d.calendarWeeksNumbersFontSize, 12), justifyContent: 'center' }}>{weekNumber(day)}</div> : null}<div className="materialdesign-calendar-day" style={{ background: outside ? outsideBackground : dayBackground, border: `1px solid ${borderColor}`, minWidth: 0, padding: 4, position: 'relative' }}><button aria-current={isToday ? 'date' : undefined} type="button" onClick={() => { this.feedback(d); this.date = new Date(day); setView(next); }} {...hover(d.calendarDayButtonRippleEffectColor, isToday ? dayButtonTodayColor : s(d.calendarDayButtonColor, 'transparent'))} style={{ background: isToday ? dayButtonTodayColor : s(d.calendarDayButtonColor, 'transparent'), border: 0, borderRadius: isToday ? '50%' : 0, color: dayNumberColor(isToday, past), cursor: 'pointer', fontFamily: isToday ? s(d.calendarDayButtonTodayFontFamily, 'inherit') : s(d.calendarDayButtonFontFamily, 'inherit'), fontSize: px(isToday ? d.calendarDayButtonTodayFontSize : d.calendarDayButtonFontSize, 14), minHeight: isM3 ? 24 : undefined, minWidth: isToday ? 28 : isM3 ? 24 : undefined }}>{label}</button>{(list.length > this.monthFit ? list.slice(0, Math.max(0, this.monthFit - 1)) : list).map((event, eventIndex) => <div className="v-event" key={eventIndex} title={eventTitle(event)} {...this.eventActions(d, event)} style={{ cursor: s(d.eventClickOid).trim() ? 'pointer' : undefined, backgroundColor: s(event.color, eventBackground), borderRadius: eventRadius, color: eventText(event), fontFamily: s(d.calendarEventFont, 'inherit'), fontSize: px(d.calendarEventFontSize, 12), height: n(d.calendarEventHeight) || undefined, marginTop: 2, padding: '0 2px' }}><span className="v-event-summary">{calendarEventHasTime(event.start) && s(event.start).slice(0, 10) === iso ? <><strong>{formatCalendarShortTime(eventMinutes(event.start), timeFormat, timeLocale)}</strong>{' '}</> : null}{s(event.name)}</span></div>)}{list.length > this.monthFit ? <button aria-label={`${list.length - Math.max(0, this.monthFit - 1)} ${VisWidget.t('calendarMoreEvents')}`} className="v-event-more" title={`${list.length - Math.max(0, this.monthFit - 1)} ${VisWidget.t('calendarMoreEvents')}`} type="button" onClick={() => { this.feedback(d); this.date = new Date(day); setView(next); }} style={{ background: 'transparent', border: 0, color: dayButtonFontColor, cursor: 'pointer', display: 'block', fontFamily: s(d.calendarEventFont, 'inherit'), fontSize: px(d.calendarEventFontSize, 12), fontWeight: 700, height: n(d.calendarEventHeight) || undefined, lineHeight: 'inherit', marginTop: 2, overflow: 'hidden', padding: '0 2px', textAlign: 'left', whiteSpace: 'nowrap', width: '100%' }}>{`+${list.length - Math.max(0, this.monthFit - 1)}`}</button> : null}</div></React.Fragment>; });
        const calendarColumns = view === 'day' ? 1 : order.length;
        const weekNumberColumn = view === 'month' && b(d.calendarWeeksNumbersShow, true);
        const firstMinute = Math.max(0, Math.min(23, Math.floor(n(d.calendarTimeAxisStartTime)))) * 60;
        const endMinute = Math.max(firstMinute + 60, Math.min(1440, Math.floor(n(d.calendarTimeAxisEndTime, 24)) * 60));
        const intervalMinutes = Math.max(1, Math.floor(n(d.calendarTimeAxisIntervalMinutes, 60)));
        const slotCount = Math.min(288, Math.ceil((endMinute - firstMinute) / intervalMinutes));
        const slotHeight = Math.max(12, n(d.calendarTimeAxisHeight, 48));
        const gridDays = Array.from({ length: dayCount }, (_, index) => { const day = new Date(start); day.setDate(start.getDate() + index); return { day, iso: isoDate(day) }; }).filter(({ day }) => shownDay(day));
        const now = new Date();
        const nowMinute = now.getHours() * 60 + now.getMinutes();
        const nowColumn = gridDays.findIndex(({ day }) => day.getTime() === today.getTime());
        // The line sits inside the slot it falls into, at its share of that slot's height.
        const nowSlot = nowColumn >= 0 && nowMinute >= firstMinute && nowMinute < endMinute && b(d.calendarNowIndicatorShow, true) ? { row: Math.floor((nowMinute - firstMinute) / intervalMinutes), share: ((nowMinute - firstMinute) % intervalMinutes) / intervalMinutes } : null;
        const stackEvents = s(d.calendarEventOverlapMode, 'column') === 'stack';
        const timeAxisWidth = Math.max(32, n(d.calendarTimeAxisWidth, 60));
        if (live) this.gridSpan = { first: firstMinute, minutes: slotCount * intervalMinutes };
        const timeGridColumns = `${timeAxisWidth + 1}px repeat(${gridDays.length}, minmax(0, 1fr))`;
        // Header and body are two grids with the same column template inside ONE scroll container, so a
        // space-taking scrollbar narrows both alike and nothing is reserved while nothing scrolls
        // (`scrollbar-gutter: stable` left an empty strip right of the days). The header sticks to the
        // top above an opened event (z-index 60 in the stylesheet); the body grows past the container
        // when its slots need more room, which is what scrolls.
        const timeGrid = <div className="v-calendar v-calendar-daily theme--light v-calendar-events" ref={live ? this.scrollToNow : undefined} style={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, overflow: 'auto', overflowAnchor: 'none' }}><div className="v-calendar-daily__head" style={{ display: 'grid', flex: '0 0 auto', gridTemplateColumns: timeGridColumns, position: 'sticky', top: 0, zIndex: 61 }}>
            <div className="materialdesign-calendar-intervals-head" style={{ alignItems: 'center', background: s(d.calendarTimeAxisHeaderBackgroundColor) || headerBackground, border: 0, display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>{b(d.calendarWeeksNumbersShow, true) ? <span style={{ color: weekNumbersColor, fontFamily: s(d.calendarWeeksNumbersFont, 'inherit'), fontSize: px(d.calendarWeeksNumbersFontSize, 12) }}>{`${VisWidget.t('calendarWeekShort')} ${weekNumber(start)}`}</span> : null}</div>
            {gridDays.map(({ day, iso }) => { const isToday = day.getTime() === today.getTime(); const past = day.getTime() < today.getTime(); const next = view === 'week' ? s(d.calendarDayButtonWeekViewGoTo, 'day') : s(d.calendarDayButtonDayViewGoTo, 'week'); const hf = view === 'week' ? s(d.calendarWeekViewHeaderFormat) : s(d.calendarDayViewHeaderFormat); const df = view === 'week' ? s(d.calendarWeekViewDayFormat) : s(d.calendarDayViewDayFormat); const header = hf ? formatMoment(day, hf, locale) : new Intl.DateTimeFormat(locale, { weekday: b(d.calendarShortWeekdays) ? 'short' : 'long' }).format(day); const label = df ? formatMoment(day, df, locale) : day.getDate(); return <div className={`v-calendar-daily_head-day ${isToday ? 'v-present' : 'v-past'}`} key={`header-${iso}`} style={{ background: headerBackground, borderBottom: `1px solid ${borderColor}`, borderRight: `1px solid ${borderColor}`, borderTop: `1px solid ${borderColor}`, minWidth: 0, paddingBottom: 1, width: 'auto' }}><div className="v-calendar-daily_head-weekday" style={{ color: isToday ? dayLabelTodayColor : s(past ? d.calendarDayLabelPreviousFontColor : '', dayLabelColor), fontFamily: isToday ? s(d.calendarDayLabelTodayFontFamily, 'inherit') : s(d.calendarDayLabelFontFamily, 'inherit'), fontSize: px(isToday ? d.calendarDayLabelTodayFontSize : d.calendarDayLabelFontSize, 13), overflow: 'hidden', padding: 4, textAlign: 'center', textTransform: 'uppercase' }}>{header}</div><div className="v-calendar-daily_head-day-label" style={{ overflow: 'hidden', paddingBottom: 3, textAlign: 'center' }}><button aria-current={isToday ? 'date' : undefined} className="v-btn--round" type="button" onClick={() => { this.feedback(d); this.date = new Date(day); setView(next); }} {...hover(d.calendarDayButtonRippleEffectColor, isToday ? dayButtonTodayColor : s(d.calendarDayButtonColor, 'transparent'))} style={{ alignItems: 'center', background: isToday ? dayButtonTodayColor : s(d.calendarDayButtonColor, 'transparent'), border: 0, borderRadius: '50%', color: dayNumberColor(isToday, past), cursor: 'pointer', display: 'inline-flex', fontFamily: isToday ? s(d.calendarDayButtonTodayFontFamily, 'inherit') : s(d.calendarDayButtonFontFamily, 'inherit'), fontSize: px(isToday ? d.calendarDayButtonTodayFontSize : d.calendarDayButtonFontSize, 14), aspectRatio: '1 / 1', justifyContent: 'center', maxWidth: '100%', minWidth: 0, padding: 0, width: isM3 ? 'min(40px, 100%)' : 'min(56px, 100%)' }}><span>{label}</span></button></div></div>; })}
        </div><div className="v-calendar-daily__scroll-area" style={{ display: 'grid', flex: '1 0 auto', gridTemplateColumns: timeGridColumns, gridTemplateRows: `repeat(${slotCount}, minmax(${slotHeight}px, 1fr))` }}>
            {Array.from({ length: slotCount }, (_, slot) => {
                const minute = firstMinute + slot * intervalMinutes;
                // The label sits on the slot's LOWER border, i.e. the next boundary, so it must show that
                // boundary's time; minute + interval/2 put a :30 offset on every hour line.
                const labelMinute = minute + intervalMinutes;
                const showLabel = slot < slotCount - 1 && (b(d.calendarTimeAxisShortIntervals, true) || labelMinute % 60 === 0);
                return <React.Fragment key={`slot-${minute}`}><div style={{ alignItems: 'flex-end', background: s(d.calendarTimeAxisBackgroundColor, 'transparent'), boxSizing: 'border-box', display: 'flex', gridColumn: 1, gridRow: slot + 1, justifyContent: 'flex-end' }}>{showLabel ? <div className="v-calendar-daily__interval-text" style={{ boxSizing: 'border-box', color: timeAxisFontColor, fontFamily: s(d.calendarTimeAxisFont, 'inherit'), fontSize: px(d.calendarTimeAxisFontSize, 12), paddingRight: 4, textAlign: 'right', transform: 'translateY(50%)', width: timeAxisWidth - 8 }}>{formatCalendarTime(labelMinute, timeFormat, timeLocale)}</div> : null}</div>{gridDays.map(({ iso }, dayIndex) => <div className="v-calendar-daily__day-interval" key={`${iso}-${minute}`} style={{ background: dayBackground, borderLeft: dayIndex === 0 ? 0 : undefined, borderRight: `1px solid ${borderColor}`, borderTop: `1px solid ${borderColor}`, gridColumn: dayIndex + 2, gridRow: slot + 1 }} />)}</React.Fragment>;
            })}
            {gridDays.flatMap(({ iso }, dayIndex) => {
                const placed = source.filter(event => calendarEventOccursOnDate(event, iso)).map(event => ({ event, slot: calendarEventSlot(event, iso, firstMinute, endMinute, intervalMinutes) })).filter((entry): entry is { event: Event; slot: NonNullable<ReturnType<typeof calendarEventSlot>> } => entry.slot !== null);
                const lanes = calendarEventLanes(placed.map(entry => entry.slot));
                return placed.map(({ event, slot }, eventIndex) => {
                    const { start: eventStart, finish, startMinute } = slot;
                    const { index, total } = lanes[eventIndex];
                    const width = stackEvents ? `calc(100% - ${index * 12 + 2}px)` : `calc(${100 / total}% - 2px)`;
                    // The box spans the whole day column and the event is placed inside it by time. The
                    // grid rows are equal, so a share of the column height is a share of the day —
                    // measured against the rows, which `ceil()` can push past the configured end time.
                    const gridMinutes = slotCount * intervalMinutes;
                    const top = (eventStart - firstMinute) / gridMinutes * 100;
                    const height = (finish - eventStart) / gridMinutes * 100;
                    // The lane's stacking order and the minimum box height go through custom properties:
                    // the `:hover` rule that opens the full text cannot beat an inline style, and this
                    // widget set's stylesheet carries no `!important`.
                    return <div className="v-event-column" key={`event-${iso}-${eventIndex}`} style={{ ['--mdw-event-lane' as string]: 1 + index, gridColumn: dayIndex + 2, gridRow: `1 / span ${slotCount}`, minHeight: 0, pointerEvents: 'none', position: 'relative' }}><div className="v-event" title={eventTitle(event)} {...this.eventActions(d, event)} style={{ cursor: s(d.eventClickOid).trim() ? 'pointer' : undefined, ['--mdw-event-left' as string]: stackEvents ? `${index * 12 + 1}px` : `calc(${index * 100 / total}% + 1px)`, ['--mdw-event-min-height' as string]: n(d.calendarEventHeight) ? `${n(d.calendarEventHeight)}px` : undefined, ['--mdw-event-width' as string]: width, backgroundColor: s(event.color, eventBackground), borderRadius: eventRadius, boxSizing: 'border-box', color: eventText(event), fontFamily: s(d.calendarEventFont, 'inherit'), fontSize: px(d.calendarEventFontSize, 12), height: `calc(${height}% - 2px)`, pointerEvents: 'auto', position: 'absolute', top: `calc(${top}% + 1px)` }}>{calendarEventHasTime(event.start) ? <div className="mdw-event-time">{formatCalendarTime(startMinute, timeFormat, timeLocale)}</div> : null}<div className="mdw-event-name">{s(event.name)}</div></div></div>;
                });
            })}
            {nowSlot ? <div className="v-current-time" style={{ gridColumn: nowColumn + 2, gridRow: nowSlot.row + 1, pointerEvents: 'none', position: 'relative', zIndex: 2 }}><div style={{ background: s(d.calendarNowIndicatorColor, '#ea4335'), height: 2, left: 0, position: 'absolute', right: 0, top: `${nowSlot.share * 100}%` }} /></div> : null}
        </div></div>;
        return <div className={`materialdesign-widget materialdesign-calendar materialdesign-vuetify-calendar${isM3 ? ` ${designStyleClasses(d, isDark)}` : ''}`} style={{ background: isM3 ? 'var(--md-sys-color-surface)' : isDark ? '#303030' : 'transparent', color: isM3 ? 'var(--md-sys-color-on-surface)' : isDark ? '#fff' : '#000', display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }}>
            {b(d.controlShow, true) ? <div className="materialdesign-vuetify-calendar-control-container" style={{ display: 'flex', flex: '0 0 auto', gap: 0, justifyContent: s(d.controlPosition, 'stretch') === 'stretch' ? 'stretch' : s(d.controlPosition) === 'left' ? 'flex-start' : s(d.controlPosition) === 'right' ? 'flex-end' : 'center' }}>{control('Prev', 'calendar-arrow-left', () => move(-1))}{control('Today', 'calendar-today', () => { this.date = new Date(); this.forceUpdate(); })}{control('Month', 'calendar-month', () => setView('month'))}{control('Week', 'calendar-week', () => setView('week'))}{control('Day', 'calendar', () => setView('day'))}{control('Next', 'calendar-arrow-right', () => move(1))}</div> : null}
            {view === 'month' ? <div ref={live ? this.monthGridRef : undefined} onTouchStart={event => { this.touchX = event.touches[0]?.clientX || 0; }} onTouchEnd={event => { const distance = (event.changedTouches[0]?.clientX || 0) - this.touchX; if (Math.abs(distance) > 30) move(distance < 0 ? 1 : -1); }} style={{ display: 'grid', flex: 1, gridAutoRows: 'minmax(0, 1fr)', gridTemplateColumns: `${weekNumberColumn ? '24px ' : ''}repeat(${calendarColumns}, minmax(0, 1fr))`, gridTemplateRows: view === 'month' ? 'auto' : undefined, minHeight: 0 }}>
                {(view as string) !== 'day' ? <>{b(d.calendarWeeksNumbersShow, true) && view === 'month' ? <div style={{ background: headerBackground, border: `1px solid ${borderColor}` }} /> : null}{order.map(day => <div key={day} style={{ background: headerBackground, border: `1px solid ${borderColor}`, color: dayLabelColor, fontFamily: s(d.calendarDayLabelFontFamily, 'inherit'), fontSize: px(d.calendarDayLabelFontSize, 12), overflow: 'hidden', padding: 4, textAlign: 'center', textTransform: 'uppercase' }}>{(() => { const hf = s(d.calendarMonthViewHeaderFormat); const dt = new Date(2024, 0, day || 7); return hf ? formatMoment(dt, hf, locale) : new Intl.DateTimeFormat(locale, { weekday: b(d.calendarShortWeekdays) ? 'short' : 'long' }).format(dt); })()}</div>)}</> : null}
                {cells}
            </div> : timeGrid}
        </div>;
    }
}

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MaterialDesignCalendar, { calendarDayCount, calendarEvent, calendarEventHasTime, calendarEventLanes, calendarEventOccursOnDate, calendarEventSlot, calendarGridStart, eventMinutes, formatCalendarShortTime, formatCalendarTime, formatMoment, isoDate, monthEventFit, timeGridScrollTop, localTimestamp, weekNumber } from './MaterialDesignCalendar';

describe('MaterialDesignCalendar overlapping events', () => {
    it('gives overlapping events their own lane and leaves separate events full width', () => {
        expect(calendarEventLanes([{ start: 0, finish: 120 }, { start: 60, finish: 180 }, { start: 360, finish: 420 }])).toEqual([{ index: 0, total: 2 }, { index: 1, total: 2 }, { index: 0, total: 1 }]);
    });

    it('reuses a lane that ended and counts the widest point of a cluster', () => {
        // The short event frees lane 0 after an hour, so the event starting two hours in takes it back.
        expect(calendarEventLanes([{ start: 0, finish: 240 }, { start: 0, finish: 60 }, { start: 120, finish: 240 }])).toEqual([{ index: 1, total: 2 }, { index: 0, total: 2 }, { index: 0, total: 2 }]);
    });
});

describe('MaterialDesignCalendar time format', () => {
    it('formats explicit 24-hour and 12-hour times independently from locale', () => {
        expect(formatCalendarTime(65, '24h', 'en-US')).toBe('01:05');
        expect(formatCalendarTime(810, '24h', 'en-US')).toBe('13:30');
        expect(formatCalendarTime(65, '12h', 'de-DE')).toBe('1:05 AM');
        expect(formatCalendarTime(810, '12h', 'de-DE')).toBe('1:30 PM');
    });

    it('distinguishes timed events from all-day dates', () => {
        expect(calendarEventHasTime('2026-07-19')).toBe(false);
        expect(calendarEventHasTime('2026-07-19T05:00:00')).toBe(true);
        expect(calendarEventHasTime('2026-07-19 05:00')).toBe(true);
    });

    it('treats all-day end dates as exclusive', () => {
        const holiday = { start: '2026-07-25', end: '2026-08-09', name: 'Holiday' };
        expect(calendarEventOccursOnDate(holiday, '2026-07-25')).toBe(true);
        expect(calendarEventOccursOnDate(holiday, '2026-08-08')).toBe(true);
        expect(calendarEventOccursOnDate(holiday, '2026-08-09')).toBe(false);
        expect(calendarEventOccursOnDate({ start: '2026-07-25' }, '2026-07-25')).toBe(true);
    });

    it('treats a midnight end timestamp (ical adapter all-day) as exclusive too', () => {
        const holiday = { start: '2026-08-10T00:00:00', end: '2026-08-13T00:00:00', name: 'Holiday' };
        expect(calendarEventOccursOnDate(holiday, '2026-08-10')).toBe(true);
        expect(calendarEventOccursOnDate(holiday, '2026-08-12')).toBe(true);
        expect(calendarEventOccursOnDate(holiday, '2026-08-13')).toBe(false);
        const timed = { start: '2026-08-10T09:00:00', end: '2026-08-11T17:00:00', name: 'Trip' };
        expect(calendarEventOccursOnDate(timed, '2026-08-11')).toBe(true);
    });

    it('formats a month-view event start like the legacy summary (minutes only when set)', () => {
        expect(formatCalendarShortTime(12 * 60, '24h')).toBe('12');
        expect(formatCalendarShortTime(9 * 60 + 30, '24h')).toBe('09:30');
        expect(formatCalendarShortTime(12 * 60, '12h')).toBe('12 PM');
        expect(formatCalendarShortTime(9 * 60 + 30, '12h')).toBe('9:30 AM');
        expect(formatCalendarShortTime(12 * 60, 'locale', 'de-DE')).toBe('12 Uhr');
    });

    it('exposes the current-time indicator fields in the time-axis group', () => {
        const group = MaterialDesignCalendar.getWidgetInfo().visAttrs?.find(attr => attr.name === 'calendarTimeAxisLayout');
        const names = (group?.fields || []).map(field => field.name);
        expect(names).toEqual(expect.arrayContaining(['calendarNowIndicatorShow', 'calendarNowIndicatorColor']));
        expect(group?.fields?.find(field => field.name === 'calendarNowIndicatorShow')).toMatchObject({ type: 'checkbox', default: true });
    });

    it('exposes an explicit time-format selector in the time-axis group', () => {
        const group = MaterialDesignCalendar.getWidgetInfo().visAttrs?.find(attr => attr.name === 'calendarTimeAxisLayout');
        const field = group?.fields?.find(item => item.name === 'calendarTimeFormat');
        expect(field).toMatchObject({ type: 'select', options: ['locale', '24h', '12h'], default: 'locale' });
    });
});

describe('formatMoment (calendar custom date-format tokens)', () => {
    const date = new Date(2024, 0, 5); // Fri 2024-01-05, local

    it('resolves numeric tokens, longest-first (no partial YYYY/DD clobber)', () => {
        expect(formatMoment(date, 'YYYY-MM-DD')).toBe('2024-01-05');
        expect(formatMoment(date, 'DD.MM.YY')).toBe('05.01.24');
        expect(formatMoment(date, 'D/M/YYYY')).toBe('5/1/2024');
    });

    it('keeps literal characters and returns empty for an empty token', () => {
        expect(formatMoment(date, 'YYYY')).toBe('2024');
        expect(formatMoment(date, '')).toBe('');
        expect(formatMoment(date, '[wk] YYYY').includes('2024')).toBe(true);
    });

    it('formats month and weekday names via the given locale', () => {
        expect(formatMoment(date, 'MMMM YYYY', 'en-US')).toBe('January 2024');
        expect(formatMoment(date, 'dddd', 'en-US')).toBe('Friday');
        expect(formatMoment(date, 'ddd', 'en-US')).toBe('Fri');
    });

    it('exposes the six custom-format fields in the widget info', () => {
        const group = MaterialDesignCalendar.getWidgetInfo().visAttrs?.find(attr => attr.name === 'calendarCustomFormats');
        const names = (group?.fields || []).map(f => f.name);
        expect(names).toEqual(expect.arrayContaining([
            'calendarMonthViewHeaderFormat', 'calendarMonthViewDayFormat',
            'calendarWeekViewHeaderFormat', 'calendarWeekViewDayFormat',
            'calendarDayViewHeaderFormat', 'calendarDayViewDayFormat',
        ]));
    });
});

describe('isoDate (local date, not UTC)', () => {
    it('formats year-month-day with zero padding, using local getters', () => {
        expect(isoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
        expect(isoDate(new Date(2026, 11, 31))).toBe('2026-12-31');
    });
});

describe('eventMinutes', () => {
    it('parses HH:MM from a T-separated or space-separated timestamp', () => {
        expect(eventMinutes('2026-07-19T05:30:00')).toBe(330);
        expect(eventMinutes('2026-07-19 23:59:00')).toBe(1439);
    });
    it('falls back to the given fallback for an all-day (time-less) value', () => {
        expect(eventMinutes('2026-07-19', 120)).toBe(120);
    });
    it('clamps to 23:59 for an out-of-range time', () => {
        expect(eventMinutes('2026-07-19T25:30')).toBe(1439);
    });
});

describe('weekNumber (ISO 8601)', () => {
    it('returns week 1 for the first Monday-containing week of the year', () => {
        expect(weekNumber(new Date(2024, 0, 1))).toBe(1); // Mon 2024-01-01
    });
    it('rolls a late-December date into week 1 of the following year', () => {
        expect(weekNumber(new Date(2025, 11, 29))).toBe(1); // Mon 2025-12-29 -> ISO week 1 of 2026
    });
});

describe('calendarGridStart', () => {
    it('backs the month grid up to the configured first weekday on/before the 1st', () => {
        const start = calendarGridStart(new Date(2026, 6, 15), 'month', 1);
        expect(isoDate(start)).toBe('2026-06-29');
    });
    it('backs the week grid up to the configured first weekday on/before the reference day', () => {
        const start = calendarGridStart(new Date(2026, 6, 23), 'week', 1);
        expect(isoDate(start)).toBe('2026-07-20');
    });
    it('leaves the day grid on the reference date at midnight', () => {
        const start = calendarGridStart(new Date(2026, 6, 23, 14, 30), 'day', 1);
        expect(isoDate(start)).toBe('2026-07-23');
        expect(start.getHours()).toBe(0);
    });
});

describe('calendarDayCount', () => {
    it('always returns a multiple of 7 for month view (full leading+trailing weeks)', () => {
        expect(calendarDayCount(new Date(2026, 6, 15), 'month', 1)).toBe(35);
    });
    it('returns 7 for week view and 1 for day view regardless of the reference date', () => {
        expect(calendarDayCount(new Date(2026, 6, 15), 'week', 1)).toBe(7);
        expect(calendarDayCount(new Date(2026, 6, 15), 'day', 1)).toBe(1);
    });
});

describe('calendarEventSlot', () => {
    const window_ = { firstMinute: 8 * 60, endMinute: 18 * 60, intervalMinutes: 60 };

    it('returns null when the event ends before or starts after the visible window', () => {
        expect(calendarEventSlot({ start: '2026-07-23T05:00', end: '2026-07-23T06:00' }, '2026-07-23', window_.firstMinute, window_.endMinute, window_.intervalMinutes)).toBeNull();
        expect(calendarEventSlot({ start: '2026-07-23T19:00', end: '2026-07-23T20:00' }, '2026-07-23', window_.firstMinute, window_.endMinute, window_.intervalMinutes)).toBeNull();
    });

    it('keeps the minutes of an event fully inside the window', () => {
        const slot = calendarEventSlot({ start: '2026-07-23T09:30', end: '2026-07-23T11:00' }, '2026-07-23', window_.firstMinute, window_.endMinute, window_.intervalMinutes);
        expect(slot).toEqual({ start: 9 * 60 + 30, finish: 11 * 60, startMinute: 9 * 60 + 30 });
    });

    it('clips to the visible window for an event that starts before it', () => {
        const slot = calendarEventSlot({ start: '2026-07-23T06:00', end: '2026-07-23T09:00' }, '2026-07-23', window_.firstMinute, window_.endMinute, window_.intervalMinutes);
        expect(slot).toEqual({ start: 8 * 60, finish: 9 * 60, startMinute: 6 * 60 });
    });

    it('gives an event without an end one interval of length', () => {
        const slot = calendarEventSlot({ start: '2026-07-23T09:00' }, '2026-07-23', window_.firstMinute, window_.endMinute, window_.intervalMinutes);
        expect(slot).toEqual({ start: 9 * 60, finish: 10 * 60, startMinute: 9 * 60 });
    });

    it('gives each day of an event over midnight its own part', () => {
        const night = { start: '2026-07-23T23:00', end: '2026-07-24T01:00' };
        const fullDay = (iso: string): unknown => calendarEventSlot(night, iso, 0, 1440, 60);
        // First day runs to midnight, the second one from midnight instead of at 23:00 again.
        expect(fullDay('2026-07-23')).toEqual({ start: 23 * 60, finish: 1440, startMinute: 23 * 60 });
        expect(fullDay('2026-07-24')).toEqual({ start: 0, finish: 60, startMinute: 23 * 60 });
        // ... and the second day's part is gone when the time axis starts after it.
        expect(calendarEventSlot(night, '2026-07-24', window_.firstMinute, window_.endMinute, window_.intervalMinutes)).toBeNull();
    });

    it('keeps the one-interval fallback for an all-day row without a time', () => {
        expect(calendarEventSlot({ start: '2026-07-22', end: '2026-07-25' }, '2026-07-23', window_.firstMinute, window_.endMinute, window_.intervalMinutes))
            .toEqual({ start: 8 * 60, finish: 9 * 60, startMinute: 8 * 60 });
    });

    it('keeps a 15 minute event 15 minutes long instead of rounding it to an interval', () => {
        const slot = calendarEventSlot({ start: '2026-07-23T09:15', end: '2026-07-23T09:30' }, '2026-07-23', window_.firstMinute, window_.endMinute, window_.intervalMinutes);
        expect(slot).toEqual({ start: 9 * 60 + 15, finish: 9 * 60 + 30, startMinute: 9 * 60 + 15 });
    });
});

describe('ical adapter rows', () => {
    it('keeps a documented start/end/name row untouched', () => {
        expect(calendarEvent({ start: '2026-08-16T09:00', end: '2026-08-16T10:00', name: 'Meeting', color: '#123456' }))
            .toMatchObject({ start: '2026-08-16T09:00', end: '2026-08-16T10:00', name: 'Meeting', color: '#123456' });
    });

    it('reads the ical field names and converts its UTC stamps to local wall-clock time', () => {
        const row = { event: 'Zahnarzt', _date: '2026-08-16T06:30:00.000Z', _end: '2026-08-16T07:15:00.000Z', _allDay: false, _calColor: '#ff0000' };
        const local = new Date('2026-08-16T06:30:00.000Z');
        const event = calendarEvent(row);
        expect(event.name).toBe('Zahnarzt');
        expect(event.color).toBe('#ff0000');
        expect(eventMinutes(event.start)).toBe(local.getHours() * 60 + local.getMinutes());
        expect(calendarEventHasTime(event.start)).toBe(true);
    });

    it('strips the time of an all-day ical row, so its exclusive end still drops the last day', () => {
        const row = { event: 'Urlaub', _date: '2026-08-14T22:00:00.000Z', _end: '2026-08-19T22:00:00.000Z', _allDay: true };
        const event = calendarEvent(row);
        const first = `${new Date('2026-08-14T22:00:00.000Z').getFullYear()}`;
        expect(calendarEventHasTime(event.start)).toBe(false);
        expect(event.start).toHaveLength(10);
        expect(event.start?.startsWith(first)).toBe(true);
        expect(calendarEventOccursOnDate(event, event.start as string)).toBe(true);
        expect(calendarEventOccursOnDate(event, event.end as string)).toBe(false);
    });

    it('leaves a zone-less timestamp alone', () => {
        expect(localTimestamp('2026-08-16T09:00:00')).toBe('2026-08-16T09:00:00');
        expect(localTimestamp('2026-08-16')).toBe('2026-08-16');
    });
});

// The Calendar used to carry its own `n()`, and it was the one copy out of fourteen that read
// `Number.isFinite(Number(v)) ? Number(v) : d`. Number('') and Number(null) are a finite 0, so
// clearing a number field in the editor did not fall back to the declared default - it wrote a
// zero. The day axis collapsed from 24 hours to 1 and the row height dropped to its 12px floor.
// Only an EMPTIED field reaches this; an untouched one is undefined and always worked.
describe('cleared number fields fall back to their default', () => {
    function cast<T>(value: unknown): T { return value as T; }

    // The day axis is a CSS grid: `repeat(<slots>, minmax(<row height>px, 1fr))` carries both
    // numbers this used to get wrong.
    function axis(extra: Record<string, unknown>): { slots: number; height: number } {
        const widget = new MaterialDesignCalendar(cast<ConstructorParameters<typeof MaterialDesignCalendar>[0]>({ context: {} }));
        widget.state = cast<typeof widget.state>({ rxData: { calendarView: 'day', calendarNowIndicatorShow: false, ...extra }, values: {} });
        const html = renderToStaticMarkup(widget.renderWidgetBody(cast<Parameters<MaterialDesignCalendar['renderWidgetBody']>[0]>({})));
        const match = html.match(/repeat\((\d+), minmax\((\d+)px/);
        if (!match) throw new Error('no day axis rendered');
        return { slots: Number(match[1]), height: Number(match[2]) };
    }

    it('keeps the 24-hour axis when the end time was cleared', () => {
        expect(axis({}).slots).toBe(24);
        expect(axis({ calendarTimeAxisEndTime: '' }).slots).toBe(24);
        expect(axis({ calendarTimeAxisEndTime: null }).slots).toBe(24);
        // A real value still wins.
        expect(axis({ calendarTimeAxisEndTime: 6 }).slots).toBe(6);
    });

    it('keeps the hourly interval when the interval was cleared', () => {
        expect(axis({ calendarTimeAxisIntervalMinutes: '' }).slots).toBe(24);
        expect(axis({ calendarTimeAxisIntervalMinutes: 30 }).slots).toBe(48);
    });

    it('keeps the row height when it was cleared', () => {
        expect(axis({}).height).toBe(48);
        expect(axis({ calendarTimeAxisHeight: '' }).height).toBe(48);
        expect(axis({ calendarTimeAxisHeight: 24 }).height).toBe(24);
    });
});

// The legacy widget scrolled the week and day view to the current time on start; without it a
// calendar starting at midnight showed only the empty night hours.
describe('timeGridScrollTop', () => {
    it('puts the current time at its share of the grid height', () => {
        expect(timeGridScrollTop(600, 420, 900, 720)).toBe(144);
        expect(timeGridScrollTop(420, 420, 900, 720)).toBe(0);
        expect(timeGridScrollTop(1319, 420, 900, 900)).toBe(899);
    });

    it('leaves the scroll alone outside the shown hours and on a grid without height', () => {
        expect(timeGridScrollTop(419, 420, 900, 720)).toBeNull();
        expect(timeGridScrollTop(1320, 420, 900, 720)).toBeNull();
        for (const height of [0, -10, Number.NaN]) expect(timeGridScrollTop(600, 420, 900, height), String(height)).toBeNull();
        for (const minutes of [0, -60, Number.NaN]) expect(timeGridScrollTop(600, 420, minutes, 720), String(minutes)).toBeNull();
        expect(timeGridScrollTop(Number.NaN, 420, 900, 720)).toBeNull();
    });
});

// Vuetify showed "N more" when a month cell had more events than fit; the port cut them off silently.
describe('monthEventFit', () => {
    it('counts the rows between the first row and the bottom padding', () => {
        expect(monthEventFit(80, 28, 20)).toBe(2);
        expect(monthEventFit(79, 28, 20)).toBe(2);
        expect(monthEventFit(51, 28, 20)).toBe(0);
        expect(monthEventFit(20, 28, 20)).toBe(0);
        expect(monthEventFit(80, 0, 20)).toBe(3);
    });

    it('sets no limit while nothing could be measured', () => {
        for (const [cell, top, row] of [[0, 28, 20], [80, 28, 0], [Number.NaN, 28, 20], [80, Number.NaN, 20], [80, -1, 20], [80, 28, -5]]) {
            expect(monthEventFit(cell, top, row), `${cell} ${top} ${row}`).toBe(Number.POSITIVE_INFINITY);
        }
    });

    it('has the word for the "more" row in every language', () => {
        const dictionaries = import.meta.glob<Record<string, string>>('../../admin/i18n/*.json', { eager: true, import: 'default' });
        expect(Object.keys(dictionaries).length).toBeGreaterThan(5);
        for (const [file, words] of Object.entries(dictionaries)) expect(words.calendarMoreEvents?.trim(), file).toBeTruthy();
    });
});

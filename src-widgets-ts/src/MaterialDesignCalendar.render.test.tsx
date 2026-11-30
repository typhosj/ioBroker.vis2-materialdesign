import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import MaterialDesignCalendar from './MaterialDesignCalendar';

function fixture<T>(value: unknown): T { return value as T; }

function render(rxData: Record<string, unknown>, values: Record<string, unknown> = {}, themeType?: string): string {
    const setValue = vi.fn();
    const calendar = new MaterialDesignCalendar(fixture<ConstructorParameters<typeof MaterialDesignCalendar>[0]>({ id: 'w00001', context: { setValue, themeType } }));
    calendar.state = fixture<typeof calendar.state>({ rxData, values });
    return renderToStaticMarkup(calendar.renderWidgetBody(fixture<Parameters<MaterialDesignCalendar['renderWidgetBody']>[0]>({})));
}

const stamp = (hour: number): string => { const date = new Date(); date.setHours(hour, 0, 0, 0); return date.toISOString(); };
// One row exactly as the ical adapter writes it into `<instance>.data.table`.
const icalTable = JSON.stringify([{ date: 'heute 10:00', event: 'Zahnarzt', _class: 'ical_privat', _date: stamp(10), _end: stamp(11), _section: '', _IDID: 'uid-1', _allDay: false, _private: false, location: '', _calName: 'privat', _calColor: '#ff0000' }]);

describe('calendar month grid', () => {
    it('shows an ical row of the current day', () => {
        expect(render({ oid: 'ical.0.data.table' }, { 'ical.0.data.table.val': icalTable })).toContain('Zahnarzt');
    });

    // A transparent day cell lets the view background through while the day numbers stay on the
    // widget's own theme colour, which is what made the grid unreadable on a dark view.
    it('paints its own surface behind the days instead of leaving them transparent', () => {
        // The grid hairline follows the theme too, so each theme names its own.
        const cell = (background: string, border = '#e0e0e0'): string => `background:${background};border:1px solid ${border};min-width:0`;
        expect(render({}, {})).not.toContain(cell('transparent'));
        expect(render({}, {})).toContain(cell('#fff'));
        expect(render({}, {}, 'dark')).toContain(cell('#303030', 'rgba(255, 255, 255, 0.24)'));
    });

    it('still honours an explicit day background', () => {
        expect(render({ calendarDayBackgroundColor: '#123456' }, {})).toContain('#123456');
    });
});

// A 15-minute event is as tall as its duration — about 14px — while the stacked time and name
// lines needed 44px, so the name was cut off entirely. Time and name now share one line, and the
// pieces the `:hover` rule has to override live in the stylesheet, not in the inline style.
describe('calendar events in the week time grid', () => {
    const week = { calendarView: 'week', oid: 'ical.0.data.table' };

    it('puts time and name on one line through classes the stylesheet can reach', () => {
        const html = render(week, { 'ical.0.data.table.val': icalTable });
        expect(html).toContain('class="mdw-event-time"');
        expect(html).toContain('class="mdw-event-name"');
    });

    it('keeps overflow, padding and the minimum height out of the inline style', () => {
        const html = render(week, { 'ical.0.data.table.val': icalTable });
        const event = html.slice(html.indexOf('class="v-event"'), html.indexOf('class="mdw-event-time"'));
        expect(event).not.toContain('overflow:hidden');
        expect(event).not.toContain('min-height:14px');
        expect(event).not.toContain('white-space:nowrap');
    });

    // Hovering widens the box to the whole day column, which a `:hover` rule can only do while
    // left and width are not inline styles.
    it('hands the lane geometry to the stylesheet so hovering can widen the box', () => {
        const html = render(week, { 'ical.0.data.table.val': icalTable });
        expect(html).toContain('--mdw-event-left:');
        expect(html).toContain('--mdw-event-width:');
        const event = html.slice(html.indexOf('class="v-event"'), html.indexOf('class="mdw-event-time"'));
        expect(event).not.toMatch(/[;"]left:/);
        expect(event).not.toMatch(/[;"]width:/);
    });

    it('carries the full text as a title for the tooltip and for screen readers', () => {
        expect(render({ ...week, calendarTimeFormat: '24h' }, { 'ical.0.data.table.val': icalTable })).toContain('title="10:00 Zahnarzt"');
    });

    it('hands the lane order to the stylesheet instead of an inline z-index', () => {
        const html = render(week, { 'ical.0.data.table.val': icalTable });
        expect(html).toContain('--mdw-event-lane:1');
        expect(html.slice(html.indexOf('class="v-event-column"'), html.indexOf('class="v-event"'))).not.toContain('z-index');
    });

    // calendarEventHeight is an editor option that only the month view ever applied.
    it('applies calendarEventHeight as the minimum box height', () => {
        expect(render({ ...week, calendarEventHeight: 30 }, { 'ical.0.data.table.val': icalTable })).toContain('--mdw-event-min-height:30px');
        expect(render(week, { 'ical.0.data.table.val': icalTable })).not.toContain('--mdw-event-min-height');
    });
});

// `scrollbar-gutter: stable` reserved the scrollbar's width even when nothing scrolled, so the day
// columns ended about 10px short of the widget's right edge while the control buttons above went
// all the way. Header and body now share one scroll container, which keeps their columns aligned
// without reserving anything.
describe('calendar time grid width', () => {
    const head = (html: string): string => html.slice(html.indexOf('class="v-calendar-daily__head"'), html.indexOf('class="materialdesign-calendar-intervals-head"'));

    for (const calendarView of ['week', 'day']) {
        it(`reserves no scrollbar gutter in the ${calendarView} view`, () => {
            expect(render({ calendarView })).not.toContain('scrollbar-gutter');
        });

        it(`keeps the ${calendarView} view header above the scrolling events`, () => {
            const html = render({ calendarView });
            expect(head(html)).toContain('position:sticky');
            expect(head(html)).toContain('top:0');
            // Above an opened event (z-index 60 in the stylesheet), else it slides over the header.
            expect(head(html)).toContain('z-index:61');
            expect(html.slice(html.indexOf('class="v-calendar v-calendar-daily'), html.indexOf('class="v-calendar-daily__head"'))).toContain('overflow:auto');
        });
    }

    // The body must still grow past the container when the slots need more room than it has.
    // A header growing after the first scroll must not make the browser move the position.
    it('opts the scrolling grid out of scroll anchoring', () => {
        for (const calendarView of ['week', 'day']) expect(render({ calendarView }), calendarView).toMatch(/class="v-calendar v-calendar-daily[^>]*overflow-anchor:none/);
        expect(render({ calendarView: 'month' })).not.toContain('overflow-anchor');
    });

    it('lets the body grow beyond the visible height so it can scroll', () => {
        const html = render({ calendarView: 'week' });
        expect(html.slice(html.indexOf('class="v-calendar-daily__scroll-area"'))).toContain('flex:1 0 auto');
    });
});

describe('calendar events in the month grid', () => {
    it('carries the full text as a title as well', () => {
        expect(render({ calendarTimeFormat: '24h', oid: 'ical.0.data.table' }, { 'ical.0.data.table.val': icalTable })).toContain('title="10:00 Zahnarzt"');
    });

    it('leaves clipping to the stylesheet so hovering can lift it', () => {
        const html = render({ oid: 'ical.0.data.table' }, { 'ical.0.data.table.val': icalTable });
        expect(html).toContain('class="materialdesign-calendar-day"');
        expect(html.slice(html.indexOf('class="v-event"'))).not.toContain('text-overflow:ellipsis');
    });
});

// The week and day view always wrote the weekday out, so "show short names for weekdays" did nothing
// there and the names were cut off in a narrow widget; the legacy widget shortened them in every view.
describe('calendar weekday names', () => {
    for (const calendarView of ['week', 'day']) {
        it(`shortens the weekday in the ${calendarView} view when asked to`, () => {
            const short = new Intl.DateTimeFormat(navigator.language, { weekday: 'short' }).format(new Date());
            const long = new Intl.DateTimeFormat(navigator.language, { weekday: 'long' }).format(new Date());
            for (const value of [true, 'true']) {
                const html = render({ calendarView, calendarShortWeekdays: value });
                expect(html, String(value)).toContain(`>${short}</div>`);
                expect(html, String(value)).not.toContain(`>${long}</div>`);
            }
            for (const value of [false, 'false', '', null, undefined]) {
                expect(render({ calendarView, calendarShortWeekdays: value }), String(value)).toContain(`>${long}</div>`);
            }
            // An own header format still wins over the switch.
            const format = calendarView === 'week' ? 'calendarWeekViewHeaderFormat' : 'calendarDayViewHeaderFormat';
            expect(render({ calendarView, calendarShortWeekdays: true, [format]: 'D' })).not.toContain(`>${short}</div>`);
        });
    }
});

// Classic painted every event text white, so an event in a light calendar color (yellow, light
// green) was unreadable; the text now follows the event's own color as in M3.
describe('calendar event text on the event color', () => {
    const isoToday = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const today = (color: unknown, colorText?: unknown): string => JSON.stringify([{ start: `${isoToday()}T10:00`, end: `${isoToday()}T11:00`, name: 'Ev', color, colorText }]);
    const eventStyle = (color: unknown, colorText?: unknown): string => { const html = render({ oid: 'c.e' }, { 'c.e.val': today(color, colorText) }); return html.slice(html.indexOf('class="v-event"'), html.indexOf('class="v-event-summary"')); };

    it('picks a dark text on a light event color and white on a dark one', () => {
        expect(eventStyle('#ffeb3b')).toContain('color:#1d1b20');
        expect(eventStyle('#0d47a1')).toContain('color:#ffffff');
    });

    it('keeps white where the color cannot be read and an own text color wins', () => {
        for (const color of ['', null, undefined, 'var(--x)', 'not-a-color', 'rgba(255, 235, 59, 0.4)']) {
            expect(eventStyle(color), String(color)).toMatch(/[;"]color:#fff[;"]/);
        }
        expect(eventStyle('#ffeb3b', '#ff0000')).toContain('color:#ff0000');
    });
});

// Fewer than seven weekdays were thrown away for the full week, so `1,2,3,4,5` never hid the weekend
// the documentation promises; the legacy widget showed exactly the listed days.
describe('calendar shown weekdays', () => {
    const count = (html: string, needle: string): number => html.split(needle).length - 1;
    const dayCells = (html: string): number => count(html, 'class="materialdesign-calendar-day"');
    const timeDays = (html: string): number => count(html, 'class="v-calendar-daily_head-day ');

    it('shows only the listed days in the month and the week view', () => {
        const month = render({ calendarWeekdays: '1,2,3,4,5' });
        expect(month).toContain('grid-template-columns:24px repeat(5, minmax(0, 1fr))');
        expect(dayCells(month) % 5).toBe(0);
        expect(dayCells(render({})) / 7).toBe(dayCells(month) / 5);
        expect(render({ calendarWeekdays: '1,2,3,4,5', calendarWeeksNumbersShow: false })).toContain('grid-template-columns:repeat(5, minmax(0, 1fr))');
        const week = render({ calendarView: 'week', calendarWeekdays: '1,2,3,4,5' });
        expect(timeDays(week)).toBe(5);
        expect(week).toContain('repeat(5, minmax(0, 1fr))');
    });

    // Cells run in calendar order from the first listed day, so the headers must too.
    it('labels the columns in calendar order from the first listed day', () => {
        const at = (html: string, names: string[]): number[] => names.map(name => html.indexOf(`>${name}</div>`));
        const ascending = (list: number[]): boolean => list.every((value, index) => value >= 0 && (index === 0 || value > list[index - 1]));
        expect(ascending(at(render({ calendarWeekdays: '1,6,3', calendarWeeksNumbersShow: false }), ['Monday', 'Wednesday', 'Saturday']))).toBe(true);
        expect(ascending(at(render({ calendarWeekdays: '2,1,0' }), ['Tuesday', 'Sunday', 'Monday']))).toBe(true);
        expect(ascending(at(render({ calendarView: 'week', calendarWeekdays: '2,1,0' }), ['Tuesday', 'Sunday', 'Monday']))).toBe(true);
    });

    it('keeps the day view on its day', () => {
        expect(timeDays(render({ calendarView: 'day', calendarWeekdays: '1,2,3,4,5' }))).toBe(1);
    });

    it('drops broken and repeated entries and falls back to the full week when nothing is left', () => {
        expect(timeDays(render({ calendarView: 'week', calendarWeekdays: ' 1, 2 ,2,1' }))).toBe(2);
        expect(timeDays(render({ calendarView: 'week', calendarWeekdays: '1,7,-1,1.5,x' }))).toBe(1);
        for (const calendarWeekdays of ['', ' ', 'x', '7,8', null, undefined]) {
            expect(timeDays(render({ calendarView: 'week', calendarWeekdays })), String(calendarWeekdays)).toBe(7);
        }
    });
});

// The corner above the time axis stays in place while the hours scroll under it; left transparent,
// the hour labels showed through behind the week number.
describe('calendar corner above the time axis', () => {
    const corner = (rxData: Record<string, unknown>, theme?: string): string => { const html = render({ calendarView: 'week', ...rxData }, {}, theme); const at = html.indexOf('class="materialdesign-calendar-intervals-head"'); return html.slice(at, html.indexOf('>', at)); };

    it('paints the header background behind the corner', () => {
        expect(corner({})).toContain('background:#fff');
        expect(corner({}, 'dark')).toContain('background:#303030');
        expect(corner({ designStyle: 'material3' })).toContain('background:var(--md-sys-color-surface-container-low)');
        expect(corner({ calendarHeaderBackground: '#abcdef' })).toContain('background:#abcdef');
        for (const value of ['', null, undefined]) expect(corner({ calendarTimeAxisHeaderBackgroundColor: value }), String(value)).not.toContain('transparent');
    });

    it('still takes its own heading background color', () => {
        expect(corner({ calendarTimeAxisHeaderBackgroundColor: '#123456' })).toContain('background:#123456');
    });
});

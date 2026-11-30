import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import MaterialDesignCalendar, { eventClickValue } from './MaterialDesignCalendar';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function fixture<T>(value: unknown): T { return value as T; }

const stamp = (hour: number): string => { const date = new Date(); date.setHours(hour, 0, 0, 0); return date.toISOString(); };
const row = { date: 'heute 10:00', event: 'Zahnarzt', _date: stamp(10), _end: stamp(11), _allDay: false, _IDID: 'ev1', _calId: 'termine@example.test', _calColor: '#4faba2' };
const table = JSON.stringify([row]);

let container: HTMLDivElement;
let root: Root;
let setValue: Mock<(id: string, value: unknown) => void>;

function mount(rxData: Record<string, unknown>): () => void {
    const calendar = new MaterialDesignCalendar(fixture<ConstructorParameters<typeof MaterialDesignCalendar>[0]>({ id: 'w00001', context: { setValue } }));
    calendar.state = fixture<typeof calendar.state>({ rxData: { oid: 'cal.table', ...rxData }, values: { 'cal.table.val': table } });
    const draw = (): void => act(() => root.render(calendar.renderWidgetBody(fixture<Parameters<MaterialDesignCalendar['renderWidgetBody']>[0]>({}))));
    draw();
    return draw;
}

const event = (): HTMLElement => {
    const found = container.querySelector<HTMLElement>('.v-event');
    if (!found) throw new Error('missing .v-event');
    return found;
};

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    setValue = vi.fn();
    (window as unknown as { vis?: { instance?: string } }).vis = { instance: 'a.f1fa48' };
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    delete (window as unknown as { vis?: unknown }).vis;
});

describe('eventClickValue', () => {
    it('wraps the unchanged row with the browser instance and the time', () => {
        expect(JSON.parse(eventClickValue('a.f1fa48', row, 1700000000000))).toEqual({ instance: 'a.f1fa48', ts: 1700000000000, event: row });
    });

    it('writes an empty event for a missing row', () => {
        expect(JSON.parse(eventClickValue('', undefined, 0))).toEqual({ instance: '', ts: 0, event: {} });
    });
});

describe('calendar event tap', () => {
    for (const calendarView of ['month', 'week']) {
        it(`writes instance and row in the ${calendarView} view`, () => {
            mount({ calendarView, eventClickOid: 'google-calendar.0.draft.edit' });
            expect(event().getAttribute('role')).toBe('button');
            act(() => { event().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
            expect(setValue).toHaveBeenCalledTimes(1);
            const [id, value] = setValue.mock.calls[0];
            expect(id).toBe('google-calendar.0.draft.edit');
            expect(JSON.parse(String(value))).toMatchObject({ instance: 'a.f1fa48', event: row });
        });
    }

    it('reacts to Enter and Space, not to other keys', () => {
        mount({ calendarView: 'week', eventClickOid: 'x.0.edit' });
        for (const key of ['Enter', ' ', 'a', 'Tab']) {
            act(() => { event().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });
        }
        expect(setValue).toHaveBeenCalledTimes(2);
    });

    it('writes an empty instance when vis has none', () => {
        delete (window as unknown as { vis?: unknown }).vis;
        mount({ calendarView: 'week', eventClickOid: 'x.0.edit' });
        act(() => { event().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        expect(JSON.parse(String(setValue.mock.calls[0][1])).instance).toBe('');
    });

    for (const eventClickOid of [undefined, '', '   ']) {
        it(`stays a plain event without an object ID (${JSON.stringify(eventClickOid)})`, () => {
            mount({ calendarView: 'week', eventClickOid });
            expect(event().getAttribute('role')).toBeNull();
            expect(event().getAttribute('tabindex')).toBeNull();
            act(() => { event().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
            expect(setValue).not.toHaveBeenCalled();
        });
    }
});

describe('a second tap on the same event', () => {
    it('writes a new value, so a script listening for changes sees it', () => {
        const now = vi.spyOn(Date, 'now');
        mount({ calendarView: 'week', eventClickOid: 'x.0.edit' });
        now.mockReturnValue(1000);
        act(() => { event().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        now.mockReturnValue(2000);
        act(() => { event().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        const [first, second] = setValue.mock.calls.map(([, value]) => JSON.parse(String(value)) as { ts: number; event: unknown });
        expect([first.ts, second.ts]).toEqual([1000, 2000]);
        expect(second.event).toEqual(first.event);
        now.mockRestore();
    });
});

describe('the time grid on start', () => {
    let scrolled: number[];
    let position: number;
    let height: number;
    let observers: Array<{ fire(): void; disconnected: boolean }>;
    const range = { calendarTimeAxisStartTime: 7, calendarTimeAxisEndTime: 22 };
    beforeEach(() => {
        scrolled = [];
        position = 0;
        height = 720;
        observers = [];
        vi.useFakeTimers({ toFake: ['Date'] });
        const now = new Date(); now.setHours(10, 0, 0, 0); vi.setSystemTime(now);
        Object.defineProperty(HTMLElement.prototype, 'scrollTop', { configurable: true, get: () => position, set: (value: number) => { position = value; scrolled.push(value); } });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get(this: HTMLElement) { return this.classList.contains('v-calendar-daily__scroll-area') ? height : 0; } });
        vi.stubGlobal('ResizeObserver', class {
            private readonly entry: { fire(): void; disconnected: boolean };
            constructor(callback: () => void) { this.entry = { fire: callback, disconnected: false }; observers.push(this.entry); }
            observe(): void { /* fired by hand */ }
            disconnect(): void { this.entry.disconnected = true; }
        });
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        delete (HTMLElement.prototype as { scrollTop?: number }).scrollTop;
        delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    });

    for (const calendarView of ['week', 'day']) {
        it(`scrolls the ${calendarView} view to the current time once`, () => {
            const redraw = mount({ calendarView, ...range });
            expect(scrolled).toEqual([144]);
            // Re-rendering (the minute clock) must not pull back a calendar the user scrolled.
            redraw();
            expect(scrolled).toEqual([144]);
        });
    }

    it('scrolls again when the calendar is mounted anew', () => {
        mount({ calendarView: 'week', ...range });
        act(() => root.unmount());
        root = createRoot(container);
        mount({ calendarView: 'week', ...range });
        expect(scrolled).toEqual([144, 144]);
    });

    // While the page settles the rows can be measured too tall; the position follows the final size.
    it('follows the grid while it changes size and nobody scrolled', () => {
        mount({ calendarView: 'week', ...range });
        height = 900;
        observers[0].fire();
        expect(scrolled).toEqual([144, 180]);
        expect(observers[0].disconnected).toBe(false);
    });

    it('stops following once the user scrolled', () => {
        mount({ calendarView: 'week', ...range });
        position = 40;
        height = 900;
        observers[0].fire();
        expect(scrolled).toEqual([144]);
        expect(observers[0].disconnected).toBe(true);
    });

    // A calendar in a closed dialog has no height on mount; it scrolls once it is shown.
    it('waits for a hidden calendar to get its height', () => {
        height = 0;
        mount({ calendarView: 'week', ...range });
        expect(scrolled).toEqual([]);
        observers[0].fire();
        expect(scrolled).toEqual([]);
        expect(observers[0].disconnected).toBe(false);
        height = 900;
        observers[0].fire();
        expect(scrolled).toEqual([180]);
    });

    it('stops watching when the calendar goes away', () => {
        height = 0;
        mount({ calendarView: 'week', ...range });
        act(() => root.unmount());
        root = createRoot(container);
        expect(observers[0].disconnected).toBe(true);
    });

    it('leaves the scroll alone when the current time is outside the shown hours', () => {
        mount({ calendarView: 'week', calendarTimeAxisStartTime: 12, calendarTimeAxisEndTime: 20 });
        expect(scrolled).toEqual([]);
        expect(observers).toHaveLength(0);
    });

    it('has nothing to scroll in the month view', () => {
        mount({ calendarView: 'month' });
        expect(scrolled).toEqual([]);
    });
});

describe('a month cell with more events than fit', () => {
    let cell: number;
    let eventHeight: number;
    let moreHeight: number;
    const iso = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const day = (count: number): string => JSON.stringify(Array.from({ length: count }, (_, i) => ({ start: `${iso()}T${String(8 + i).padStart(2, '0')}:00`, end: `${iso()}T${String(9 + i).padStart(2, '0')}:00`, name: `Event ${i}` })));
    const show = (count: number, rxData: Record<string, unknown> = {}): { calendar: MaterialDesignCalendar; draw(): void } => {
        const calendar = new MaterialDesignCalendar(fixture<ConstructorParameters<typeof MaterialDesignCalendar>[0]>({ id: 'w00001', context: { setValue } }));
        calendar.state = fixture<typeof calendar.state>({ rxData: { oid: 'cal.day', ...rxData }, values: { 'cal.day.val': day(count) } });
        vi.spyOn(calendar, 'forceUpdate').mockImplementation(() => undefined);
        const draw = (): void => act(() => root.render(calendar.renderWidgetBody(fixture<Parameters<MaterialDesignCalendar['renderWidgetBody']>[0]>({}))));
        draw();
        draw();
        return { calendar, draw };
    };
    const today = (): HTMLElement => {
        const found = container.querySelector<HTMLElement>('button[aria-current="date"]')?.parentElement;
        if (!found) throw new Error('missing today');
        return found;
    };
    beforeEach(() => {
        cell = 80;
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get(this: HTMLElement) { return this.classList.contains('materialdesign-calendar-day') ? cell : 0; } });
        eventHeight = 18;
        moreHeight = 18;
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get(this: HTMLElement) { return this.classList.contains('v-event') ? eventHeight : this.classList.contains('v-event-more') ? moreHeight : 0; } });
        // 4 px padding, a 24 px line for the day number, then the row's 2 px margin.
        Object.defineProperty(HTMLElement.prototype, 'offsetTop', { configurable: true, get(this: HTMLElement) { return this.classList.contains('v-event') || this.classList.contains('v-event-more') ? 30 : 0; } });
    });
    afterEach(() => {
        delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
        delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
        delete (HTMLElement.prototype as { offsetTop?: number }).offsetTop;
        vi.restoreAllMocks();
    });

    it('shows what fits and a row for the rest', () => {
        show(4);
        expect(today().querySelectorAll('.v-event')).toHaveLength(1);
        expect(today().querySelector('.v-event-more')?.textContent).toBe('+3');
        expect(today().querySelector('.v-event-more')?.getAttribute('aria-label')).toBe('3 calendarMoreEvents');
    });

    it('shows every event when they fit', () => {
        show(2);
        expect(today().querySelectorAll('.v-event')).toHaveLength(2);
        expect(today().querySelector('.v-event-more')).toBeNull();
    });

    it('keeps only the row when not even one event fits beside it', () => {
        cell = 45;
        show(2);
        expect(today().querySelectorAll('.v-event')).toHaveLength(0);
        expect(today().querySelector('.v-event-more')?.textContent).toBe('+2');
        expect(today().querySelector('.v-event-more')?.getAttribute('aria-label')).toBe('2 calendarMoreEvents');
    });

    // Measured on the shorter "more" row, one event would fit again, and on the next render not.
    it('settles when an event row is taller than the "more" row', () => {
        eventHeight = 30;
        const { calendar, draw } = show(3);
        // What componentDidUpdate does after each render.
        for (let round = 0; round < 3; round++) { (calendar as unknown as { measureMonth(): void }).measureMonth(); draw(); }
        expect(today().querySelectorAll('.v-event')).toHaveLength(0);
        expect(today().querySelector('.v-event-more')?.textContent).toBe('+3');
        expect(today().querySelector('.v-event-more')?.getAttribute('aria-label')).toBe('3 calendarMoreEvents');
        expect(calendar.forceUpdate).toHaveBeenCalledTimes(1);
    });

    it('sets no limit when no day has an event', () => {
        const { calendar } = show(0);
        expect(container.querySelector('.v-event-more')).toBeNull();
        expect(calendar.forceUpdate).not.toHaveBeenCalled();
    });

    it('opens the day in the view its day number leads to', () => {
        const { calendar, draw } = show(4, { calendarDayButtonMonthViewGoTo: 'day' });
        act(() => { today().querySelector<HTMLElement>('.v-event-more')?.click(); });
        expect((calendar as unknown as { view: string }).view).toBe('day');
        draw();
        expect(container.querySelector('.v-calendar-daily')).not.toBeNull();
    });
});

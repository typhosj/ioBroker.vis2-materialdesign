import type { Example, FamilyExamples } from '../example';

const D = '0_userdata.0.demo.';
const CALENDAR = { width: 420, height: 440 };

const typical = (en: string, de: string): Pick<Example, 'id' | 'label' | 'purpose'> => ({ id: 'typical', label: { en: 'Typical', de: 'Typisch' }, purpose: { en, de } });
const text = (id: string, en: string, de: string, pen: string, pde: string): Pick<Example, 'id' | 'label' | 'purpose'> => ({ id, label: { en, de }, purpose: { en: pen, de: pde } });

const events = { oid: `${D}calendar.events`, calendarShortWeekdays: true };
const timeAxis = { calendarTimeAxisStartTime: 7, calendarTimeAxisEndTime: 22 };

export const calendar: FamilyExamples = {
    MaterialDesignCalendar: [
        { ...typical('The family month with week numbers; tap a day to open its week.', 'Der Familienmonat mit Kalenderwochen; ein Tipp auf einen Tag öffnet seine Woche.'), size: CALENDAR, data: { ...events } },
        { ...text('week', 'Week', 'Woche', 'Seven days on a time axis from 7 to 22 o\'clock, scrolled to the current time.', 'Sieben Tage auf einer Zeitachse von 7 bis 22 Uhr, zur aktuellen Uhrzeit gescrollt.'), size: CALENDAR, data: { ...events, ...timeAxis, calendarView: 'week' } },
        { ...text('work-week', 'Work week', 'Arbeitswoche', 'Monday to Friday only, for office and school days.', 'Nur Montag bis Freitag, für Büro- und Schultage.'), size: CALENDAR, data: { ...events, ...timeAxis, calendarView: 'week', calendarWeekdays: '1,2,3,4,5' } },
        { ...text('day', 'Day', 'Tag', 'Today in half hours; only full hours are labelled.', 'Heute in halben Stunden; nur volle Stunden sind beschriftet.'), size: CALENDAR, data: { ...events, ...timeAxis, calendarView: 'day', calendarTimeAxisIntervalMinutes: 30, calendarTimeAxisShortIntervals: false } },
        { ...text('icon-controls', 'Icon controls', 'Symbol-Steuerung', 'Outlined icon buttons without text leave a small tile more room.', 'Umrandete Symbolknöpfe ohne Text lassen einer kleinen Kachel mehr Platz.'), size: { width: 320, height: 360 }, data: { ...events, controlShowLabel: false, controlButtonLayout: 'outlined' } },
        { ...text('wall-display', 'Wall display', 'Wanddisplay', 'Without controls and week numbers: the month at a glance.', 'Ohne Steuerung und Kalenderwochen: der Monat auf einen Blick.'), size: CALENDAR, data: { ...events, controlShow: false, calendarWeeksNumbersShow: false } },
    ],
};

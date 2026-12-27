import React from 'react';
import '@fontsource/jura/files/jura-latin-400-normal.woff2';
import '@fontsource/roboto-condensed/files/roboto-condensed-latin-400-normal.woff2';

import type { RxRenderWidgetProps, RxWidgetInfo, RxWidgetInfoAttributesField, VisRxWidgetProps, VisRxWidgetState, WidgetData } from '@iobroker/types-vis-2';
// A custom field writes straight into the store, so it has to set the sentinel itself.
import { changedKeys, markTouchedIn } from './autoFillKeys';
import { IconFilePicker, type PickerSocket, type PickerTexts, type PickerTheme } from './IconFilePicker';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';
import { previewSources, type PresetValues, type PreviewSource } from './previewRegistry';
import { DEFAULT_DARK_THEME_OID, cssVariable, decodeThemeId, themeEntries, themeKeyDefaults, type ThemeEntry, type ThemeType } from './themeKeys';
// Only the `group_*` headers: the full dictionary is fetched per language by vis-2 from
// `widgets/<name>/i18n/`, but group headers go through the legacy dictionary bridged below.
import groupLabels from './generated/groupLabels.json';
import '../../fonts.css';
import './mdi-font.css';
import './material-symbols.css';
import './materialdesign-mdc.css';
import './vis2-editor-dialog.css';
import './material3-tokens.css';
import './material3-components.css';

// VIS2 resolves attribute-group headers via the legacy dictionary, which component i18n does not populate.
(function registerGroupLabels(): void {
    const win = window as unknown as { systemDictionary?: Record<string, Record<string, string>> };
    const sd = (win.systemDictionary ||= {});
    (Object.keys(groupLabels) as Array<keyof typeof groupLabels>).forEach(lang => {
        const words = groupLabels[lang] as Record<string, string>;
        Object.keys(words).forEach(key => {
            (sd[key] ||= {})[lang as string] = words[key];
        });
    });
})();

export interface BaseRxData {
    oid: string;
    label: string;
    prefix: string;
    suffix: string;
    color: string;
    size: string;
    icon: string;
    value: string;
}

export interface PressState {
    active?: boolean;
    hovered?: boolean;
}

export interface WidgetState extends VisRxWidgetState {
    active?: boolean;
    hovered?: boolean;
}

export const setColor = '#ffc107';
export const MAX_DYNAMIC_ITEMS = 100;

export function stringValue(value: unknown, fallback = ''): string {
    return typeof value === 'string'
        ? value
        : typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint'
          ? String(value)
          : fallback;
}

// The three coercions every widget needs for an rxData field, and the reason they are here rather
// than copied per widget: VIS2 stores an untouched attribute as '' or null and hands numbers back
// as strings, so Number('') === 0 is finite and would silently beat the declared default. Every
// caller reads user-entered options, so ''/null/'null' always mean "not set", never a value.
export function textValue(value: unknown, fallback = ''): string {
    return value === undefined || value === null || value === '' || value === 'null' ? fallback : stringValue(value, fallback);
}

export function numberValue(value: unknown, fallback = 0): number {
    return value === undefined || value === null || value === '' || !Number.isFinite(Number(value)) ? fallback : Number(value);
}

// The same "not set" rule as numberValue, but with no default to fall back to: `undefined` keeps the
// key out of a chart.js config or an Intl option entirely, where a 0 would overwrite the library's
// own default rather than leave it alone.
export function optionalNumber(value: unknown): number | undefined {
    return value === undefined || value === null || value === '' || !Number.isFinite(Number(value)) ? undefined : Number(value);
}

export function boolValue(value: unknown, fallback = false): boolean {
    return value === undefined || value === null || value === '' ? fallback : value === true || value === 'true' || value === 1 || value === '1';
}

export function isReadOnly(data: { readOnly?: unknown }): boolean {
    return boolValue(data.readOnly);
}

export const VISIBILITY_CONDITIONS = ['==', '!=', '<=', '>=', '<', '>', 'consist', 'not consist', 'exist', 'not exist'] as const;

export function visibleBy(condition: unknown, expected: unknown, value: unknown): boolean {
    switch (condition) {
        case '!=': return String(value) !== String(expected);
        case '<=': return numberValue(value) <= numberValue(expected);
        case '>=': return numberValue(value) >= numberValue(expected);
        case '<': return numberValue(value) < numberValue(expected);
        case '>': return numberValue(value) > numberValue(expected);
        case 'consist': return String(value).includes(String(expected));
        case 'not consist': return !String(value).includes(String(expected));
        case 'exist': return value !== undefined && value !== null;
        case 'not exist': return value === undefined || value === null;
        default: return String(value) === String(expected);
    }
}

// How many indexed rows a "count" option asks for. VIS 1 stored the LAST INDEX in these options, so
// its "number of data sets = 3" drew four — the label promised one thing and the loop `i <= count`
// did another. Here the number means the number of rows, and the editor hides the row at index
// `count` (vis-2 always expands 0..count, one more than we want).
export function itemCount(value: unknown, fallback = 1): number {
    return Math.max(1, boundedCount(value, fallback, MAX_DYNAMIC_ITEMS));
}

export function boundedCount(value: unknown, fallback = 0, max = MAX_DYNAMIC_ITEMS): number {
    const parsed = Number(value);
    return Math.min(max, Math.max(0, Math.floor(Number.isFinite(parsed) ? parsed : fallback)));
}

const SAFE_WIDGET_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function safeWidgetUrl(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const url = value.trim();
    // eslint-disable-next-line no-control-regex -- browser URL parsing ignores these obfuscating controls
    if (!url || /[\u0000-\u001f\u007f]/.test(url) || /^[\\/]{2}/.test(url)) return undefined;
    const scheme = url.match(/^([a-z][a-z\d+.-]*):/i)?.[1];
    return !scheme || SAFE_WIDGET_PROTOCOLS.has(`${scheme.toLowerCase()}:`) ? url : undefined;
}

export const commonAttrs = [
    {
        name: 'common',
        label: 'group_common',
        fields: [
            {
                name: 'oid',
                label: 'oid',
                type: 'id',
            },
            {
                name: 'label',
                label: 'label',
                type: 'text',
                default: '',
            },
        ],
    },
];

export const valueTextAttrs = [
    ...commonAttrs,
    {
        name: 'text',
        fields: [
            {
                name: 'prefix',
                label: 'prefix',
                type: 'text',
                default: '',
            },
            {
                name: 'suffix',
                label: 'suffix',
                type: 'text',
                default: '',
            },
        ],
    },
];

// vis-2 keeps every field of a subscribed state in `values`; its type declares only some of them.
export type StateField = 'val' | 'lc' | 'ts' | 'ack' | 'q' | 'from';
export function stateValue(state: VisRxWidgetState, oid: string, field: StateField = 'val'): ioBroker.StateValue | undefined {
    return oid ? (state.values as Record<string, ioBroker.StateValue> | undefined)?.[`${oid}.${field}`] : undefined;
}

/**
 * Keeps Tab inside a modal: wraps from the last item to the first and back. Shift+Tab on the modal
 * itself (focused after a click on non-focusable content) goes to the last item, not out of it.
 */
export function wrapTabFocus(event: React.KeyboardEvent<HTMLElement>, items: HTMLElement[]): void {
    if (event.key !== 'Tab') {
        return;
    }
    if (!items.length) {
        event.preventDefault();
        return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === event.currentTarget)) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
    }
}

export function visLocale(): string | undefined {
    if (typeof window === 'undefined') return undefined;
    const win = window as unknown as { vis?: { language?: string }; systemLang?: string };
    return win.vis?.language || win.systemLang || window.navigator.language;
}

// moment's escape convention, which both formatters below replaced: text in [brackets] is literal.
// Without it every d/h/m/s of a unit label was a token — `hh:mm [Std]` rendered `08:30 St0` — and
// existing MDW 1.x configs carry those brackets already.
function replaceTokens(template: string, pattern: RegExp, replace: (token: string) => string): string {
    return template
        .split(/(\[[^\]]*\])/)
        .map(part => (part.startsWith('[') && part.endsWith(']') ? part.slice(1, -1) : part.replace(pattern, replace)))
        .join('');
}

// Longer tokens must precede shorter ones so YYYY beats YY.
export function formatMoment(date: Date, token: string, locale?: string): string {
    if (!token) return '';
    const pad = (value: number): string => String(value).padStart(2, '0');
    const hours12 = date.getHours() % 12 || 12;
    const intl = (options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(locale, options).format(date);
    const time: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
    const longDate: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
    const shortDate: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };
    const map: Record<string, () => string> = {
        // moment's localized presets. Without them a template such as the Line History tooltip
        // default `lll` came out letter for letter.
        LTS: () => intl({ ...time, second: '2-digit' }),
        LT: () => intl(time),
        LLLL: () => intl({ weekday: 'long', ...longDate, ...time }),
        LLL: () => intl({ ...longDate, ...time }),
        LL: () => intl(longDate),
        L: () => intl({ year: 'numeric', month: '2-digit', day: '2-digit' }),
        llll: () => intl({ weekday: 'short', ...shortDate, ...time }),
        lll: () => intl({ ...shortDate, ...time }),
        ll: () => intl(shortDate),
        l: () => intl({ year: 'numeric', month: 'numeric', day: 'numeric' }),
        YYYY: () => String(date.getFullYear()),
        YY: () => String(date.getFullYear()).slice(-2),
        MMMM: () => new Intl.DateTimeFormat(locale, { month: 'long' }).format(date),
        MMM: () => new Intl.DateTimeFormat(locale, { month: 'short' }).format(date).replace('.', ''),
        MM: () => pad(date.getMonth() + 1),
        M: () => String(date.getMonth() + 1),
        DD: () => pad(date.getDate()),
        D: () => String(date.getDate()),
        dddd: () => new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(date),
        ddd: () => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date).replace('.', ''),
        dd: () => new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(date),
        HH: () => pad(date.getHours()),
        H: () => String(date.getHours()),
        hh: () => pad(hours12),
        h: () => String(hours12),
        mm: () => pad(date.getMinutes()),
        m: () => String(date.getMinutes()),
        ss: () => pad(date.getSeconds()),
        s: () => String(date.getSeconds()),
        A: () => (date.getHours() < 12 ? 'AM' : 'PM'),
        a: () => (date.getHours() < 12 ? 'am' : 'pm'),
    };
    return replaceTokens(token, /LTS|LT|LLLL|LLL|LL|L|llll|lll|ll|l|YYYY|YY|MMMM|MMM|MM|M|dddd|ddd|dd|DD|D|HH|H|hh|h|mm|m|ss|s|A|a/g, match => (map[match] ? map[match]() : match));
}

// The largest unit present accumulates the overflow, matching moment-duration-format.
export function formatDurationTokens(totalSeconds: number, template: string): string {
    const units: Array<[string, number]> = [['d', 86400], ['h', 3600], ['m', 60], ['s', 1]];
    // Which units the template asks for is decided on the tokens ALONE: a `[Stunden]` label contains
    // a `d`, and counting that as the days unit handed it the overflow that `hh` was supposed to get.
    const tokens = template.replace(/\[[^\]]*\]/g, '');
    if (!units.some(([letter]) => tokens.includes(letter))) return String(totalSeconds);
    const sign = totalSeconds < 0 ? '-' : '';
    let remainder = Math.abs(Math.floor(totalSeconds));
    const values: Record<string, number> = {};
    for (const [letter, per] of units) {
        if (!tokens.includes(letter)) continue;
        values[letter] = Math.floor(remainder / per);
        remainder %= per;
    }
    return sign + replaceTokens(template, /dd|hh|mm|ss|d|h|m|s/g, token => {
        const value = values[token[0]];
        if (value === undefined) return token;
        return token.length === 2 ? String(value).padStart(2, '0') : String(value);
    });
}

export function humanizeDuration(totalSeconds: number, locale?: string): string {
    const abs = Math.abs(totalSeconds);
    const table: Array<[Intl.NumberFormatOptions['unit'], number]> = [
        ['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400],
        ['hour', 3600], ['minute', 60], ['second', 1],
    ];
    let unit: Intl.NumberFormatOptions['unit'] = 'second';
    let value = Math.round(abs);
    for (const [candidate, per] of table) {
        if (abs >= per) { unit = candidate; value = Math.round(abs / per); break; }
    }
    try {
        return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(value);
    } catch {
        return `${value} ${unit}${value === 1 ? '' : 's'}`;
    }
}

// Route every HTML sink through html() below: on* handlers and javascript: URLs execute when
// inserted via innerHTML, and state values reach these sinks.
// `style` is in here for two reasons: its rules are page-wide, so one state value could hide or
// cover the whole VIS view, and its text content is re-parsed on the way back out - the
// math/mglyph/style shape turns an inert `<img onerror>` inside it into a live element.
// `animate`/`set`/`animateTransform` are in here because they write OTHER elements' attributes at
// run time: `<svg><a><animate attributeName="href" to="javascript:…">` sets a URL the attribute
// pass below never sees, since neither `attributeName` nor `to`/`values`/`from` is a URL attribute
// on the animation element itself.
const UNSAFE_ELEMENTS = 'script,style,iframe,object,embed,base,meta,link,form,noscript,animate,set,animateTransform,animateMotion';
const HTML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'background', 'poster', 'data']);
// Texts repeat on every render, so the result is remembered. Bounded in count and length: markup with a
// counter or a clock in it is a new text on every change.
const SANITIZED_MAX_ENTRIES = 500;
const SANITIZED_MAX_LENGTH = 10_000;
const sanitized = new Map<string, string>();
export function sanitizeHtml(input: unknown): string {
    if (input === null || input === undefined) return '';
    const html = stringValue(input);
    if (!html) return html;
    // No parser to sanitize with (any non-browser render): escape the markup instead of handing it
    // through untouched. vis-2 runs widgets in the browser only, so nothing reaches this today — it
    // is here so the one sink that matters fails closed rather than open if that ever changes.
    if (typeof document === 'undefined') return html.replace(/[&<>"']/g, character => HTML_ENTITIES[character]);
    // Without these characters the parser hands the text back as it is.
    if (!/[<>&\u00a0]/.test(html)) return html;
    const known = sanitized.get(html);
    if (known !== undefined) return known;
    const template = document.createElement('template');
    template.innerHTML = html;
    template.content.querySelectorAll(UNSAFE_ELEMENTS).forEach(element => element.remove());
    template.content.querySelectorAll('*').forEach(element => {
        for (const attribute of Array.from(element.attributes)) {
            const name = attribute.name.toLowerCase();
            const value = attribute.value;
            if (name.startsWith('on')) {
                element.removeAttribute(attribute.name);
                // eslint-disable-next-line no-control-regex -- deliberately strip C0 controls/space that obfuscate `java\0script:`
            } else if (URL_ATTRS.has(name) && /^(?:javascript|vbscript|data:text\/html)/i.test(value.replace(/[\x00-\x20]+/g, ''))) {
                element.removeAttribute(attribute.name);
            } else if (name === 'style' && /(?:expression|javascript:|vbscript:|url\s*\(\s*['"]?\s*(?:javascript|vbscript):)/i.test(value)) {
                element.removeAttribute(attribute.name);
            }
        }
    });
    const result = template.innerHTML;
    if (html.length <= SANITIZED_MAX_LENGTH) {
        if (sanitized.size >= SANITIZED_MAX_ENTRIES) sanitized.clear();
        sanitized.set(html, result);
    }
    return result;
}

export function html(input: unknown): { dangerouslySetInnerHTML: { __html: string } } {
    return { dangerouslySetInnerHTML: { __html: sanitizeHtml(input) } };
}

export function accessibleText(input: unknown, fallback: string): string {
    // Plain text either way, so without a parser the raw input can be stripped directly — going
    // through sanitizeHtml there would escape the markup and leave the entities showing.
    if (typeof document === 'undefined') return stringValue(input).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || fallback;
    const template = document.createElement('template');
    template.innerHTML = sanitizeHtml(input);
    return template.content.textContent?.trim() || fallback;
}

let widgetUid = 0;
// Ids that aria-labelledby points at must differ between widgets of one page.
export function nextWidgetUid(): number {
    return ++widgetUid;
}

// Name rule for controls without visible text: the configured `ariaLabel`, else the generic name.
// Whitespace-only counts as empty.
export const ariaLabelField = { name: 'ariaLabel', label: 'ariaLabel', type: 'text' } as const;

export function ariaName(ariaLabel: unknown, fallbackKey: string): string {
    return stringValue(ariaLabel).trim() || VisWidget.t(fallbackKey);
}

export function sizeCss(value: unknown, fallbackPx: number): string {
    if (typeof value === 'string') {
        const text = value.trim();
        if (text.startsWith('var(') || /[a-z%)]$/i.test(text)) return text;
    }
    const num = value === '' || value === null || value === undefined ? NaN : Number(value);
    return `${Number.isFinite(num) ? num : fallbackPx}px`;
}

export function setStateValue(props: VisRxWidgetProps, oid: string, value: ioBroker.StateValue): void {
    const context = (props as unknown as { context?: { setValue?: (id: string, value: ioBroker.StateValue) => void } }).context;
    if (oid && context?.setValue) {
        context.setValue(oid, value);
    }
}

/** Custom properties the theme writes on the widget element; a portal in the page body does not inherit them. */
export function ownCssVariables(host: HTMLElement | null | undefined): Record<string, string> {
    const result: Record<string, string> = {};
    if (!host) return result;
    for (let index = 0; index < host.style.length; index++) {
        const name = host.style[index];
        if (name.startsWith('--')) result[name] = host.style.getPropertyValue(name);
    }
    return result;
}

export const SLIDER_WRITE_INTERVAL = 200;

// Dragging a slider used to write on every pointermove — hundreds of writes per drag, which the
// bus and the device at the end of it cannot keep up with (a Zigbee lamp lags seconds behind).
// The first move is sent at once so a tap still reacts, the rest is collapsed to one write per
// interval, and `flush()` guarantees the value the finger stopped on is the value that lands.
export class SliderWriter {
    private timer?: number;
    private pendingOid?: string;
    private pendingValue?: ioBroker.StateValue;
    private lastSent = 0;

    constructor(
        private readonly interval: number = SLIDER_WRITE_INTERVAL,
        private readonly blocked: () => boolean = () => false,
    ) {}

    write(props: VisRxWidgetProps, oid: string, value: ioBroker.StateValue): void {
        if (!oid) {
            return;
        }
        const now = Date.now();
        const wait = this.interval - (now - this.lastSent);
        this.pendingOid = oid;
        this.pendingValue = value;
        if (wait <= 0 && this.timer === undefined) {
            this.send(props);
            return;
        }
        if (this.timer === undefined) {
            this.timer = window.setTimeout(() => {
                this.timer = undefined;
                this.send(props);
            }, Math.max(0, wait));
        }
    }

    // Pointer up: whatever is still queued goes out now, without waiting for the interval.
    flush(props: VisRxWidgetProps): void {
        if (this.timer !== undefined) {
            window.clearTimeout(this.timer);
            this.timer = undefined;
        }
        this.send(props);
    }

    cancel(): void {
        if (this.timer !== undefined) {
            window.clearTimeout(this.timer);
            this.timer = undefined;
        }
        this.pendingOid = undefined;
        this.pendingValue = undefined;
    }

    private send(props: VisRxWidgetProps): void {
        if (this.pendingOid === undefined || this.pendingValue === undefined) {
            return;
        }
        this.lastSent = Date.now();
        const oid = this.pendingOid;
        const value = this.pendingValue;
        this.pendingOid = undefined;
        this.pendingValue = undefined;
        if (!this.blocked()) setStateValue(props, oid, value);
    }
}

export function parseActionValue(value: string): ioBroker.StateValue {
    if (value === 'true') {
        return true;
    }
    if (value === 'false') {
        return false;
    }
    // Finite only: `1.2e4567` would become Infinity, which JSON sends as null.
    if (value !== '' && Number.isFinite(Number(value))) {
        return Number(value);
    }
    return value;
}

/**
 * Writes a value typed into a widget field. A data point of type `string` gets the text unchanged:
 * parsing would turn every text that looks like a number into one, among them about 7 % of the
 * vis-2 browser IDs `{instance}` resolves to (`3.141592`, `1.2e4567`). Any other data point, and one
 * whose object cannot be read, gets `parseActionValue` as before.
 * Known limit: with a socket the write waits for one `getObject` round trip.
 *
 * @param props Widget props with the vis-2 context
 * @param oid Data point to write; empty writes nothing
 * @param raw Value as configured, after vis-2 bindings
 */
export function writeActionValue(props: VisRxWidgetProps, oid: string, raw: string): void {
    if (!oid) return;
    const socket = (props as unknown as { context?: { socket?: { getObject?: (id: string) => Promise<ioBroker.Object | null | undefined> } } }).context?.socket;
    if (!socket?.getObject) {
        setStateValue(props, oid, parseActionValue(raw));
        return;
    }
    void socket
        .getObject(oid)
        .catch(() => null)
        .then(obj => setStateValue(props, oid, obj?.common && (obj.common as { type?: string }).type === 'string' ? raw : parseActionValue(raw)));
}

// An overlay (drawer, dialog) can never beat a sibling widget with its own z-index: as soon as the
// user sets "z-index" in the widget's CSS-general settings, the vis-2 wrapper element becomes a
// stacking context and every z-index inside it is only sorted against its own siblings. So the
// wrapper itself has to be lifted while the overlay is open — it is vis-2's element, hence the walk
// up from our own root node.
// Known limit: vis-2 re-rendering the wrapper drops the lift again; re-apply on our next render is
// enough in practice. Move the overlay into a portal if that ever proves too weak.
export function liftWidgetLayer(root: HTMLElement | null, zIndex: number | null): void {
    const wrapper = root?.parentElement;
    if (!wrapper) return;
    // The wrapper usually carries the z-index the user set in the widget's CSS-general settings, so
    // closing has to put that value back — clearing the property would drop the widget's own layer.
    if (zIndex === null) {
        if (wrapper.dataset.mdwLiftedFrom === undefined) return;
        wrapper.style.zIndex = wrapper.dataset.mdwLiftedFrom;
        delete wrapper.dataset.mdwLiftedFrom;
        return;
    }
    if (wrapper.dataset.mdwLiftedFrom === undefined) wrapper.dataset.mdwLiftedFrom = wrapper.style.zIndex;
    wrapper.style.zIndex = String(zIndex);
}

// Trap: `pointer-events: none` on a widget's own root does not let clicks through to the widgets
// below, because the vis-2 wrapper around it is a hit target of its own. In the editor the widget
// has to stay selectable, so the wrapper is switched back there. Returns the wrapper it switched.
export function passWrapperClicks(root: HTMLElement | null, editMode: boolean | undefined): HTMLElement | null {
    const wrapper = root?.parentElement ?? null;
    if (wrapper) wrapper.style.pointerEvents = editMode ? '' : 'none';
    return wrapper;
}

export function card(children: React.ReactNode): React.JSX.Element {
    return <div style={{ boxSizing: 'border-box', width: '100%', height: '100%', padding: 8 }}>{children}</div>;
}

export function squarePreview(glyph: string): string {
    return (
        '<style>@font-face{font-family:"Material Design Icons";src:url("widgets/vis2-materialdesign/img/materialdesignicons-webfont.woff2") format("woff2");}' +
        '.mdw-prev-icon{font-family:"Material Design Icons";font-weight:normal;font-style:normal;line-height:1;display:inline-block;}</style>' +
        '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:0;">' +
        '<div style="width:100%;max-width:44px;aspect-ratio:1;border-radius:8px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);box-sizing:border-box;">' +
        `<span class="mdw-prev-icon" style="font-size:22px;color:#44739e;">&#x${glyph};</span></div></div>`
    );
}

// A field counts as "set" only when it deviates from what a fresh insert would have written, so a
// checkbox VIS2 materialises as `false` without a default does not count as the user's doing.
export function fieldIsSet(field: RxWidgetInfoAttributesField, data: WidgetData): boolean {
    const { name, default: def } = field as { name?: string; default?: string | number | boolean };
    if (!name) {
        return false;
    }
    const value = data[name];
    const fallback = def ?? (typeof value === 'boolean' ? false : undefined);
    // Compared as text: VIS2 hands a number field back as the string "4" against a numeric default 4,
    // and a strict comparison would read every such widget as touched.
    return value !== undefined && value !== null && value !== '' && String(value) !== String(fallback);
}

export function createInfo(id: string, name: string, attrs: RxWidgetInfo['visAttrs'], advancedGroups: readonly string[] = []): RxWidgetInfo {
    const shared: RxWidgetInfoAttributesField[] = [
        // Material 3 for NEWLY inserted widgets only: VIS2 materialises declared defaults at insert
        // time and never revisits saved widgets, so this cannot repaint an existing project. The
        // project fallback below and the adapter's designStyle state both stay 'legacy' for that.
        { name: 'designStyle', type: 'select', label: 'designStyle', options: [{ value: 'default', label: 'designStyle_default' }, { value: 'legacy', label: 'legacy' }, { value: 'material3', label: 'material3' }], default: 'material3' },
        ...themeFields(name),
    ];
    const advanced = new Set(advancedGroups);
    const advancedFields = attrs.filter(group => advanced.has(group.name)).flatMap(group => [...group.fields]);
    if (advancedFields.length) {
        // Right behind designStyle, ahead of the theme block — a master switch buried under ~40 theme
        // selectors is one nobody finds.
        shared.splice(1, 0, { name: 'showAdvanced', type: 'checkbox', label: 'showAdvanced' });
    }
    // Three-state on purpose. Untouched, the switch has no key at all and the answer is derived: a
    // widget carried over from an upstream project already holds advanced values, and hiding those
    // would lose them from view. Once the user has actually flipped it, their choice wins in BOTH
    // directions — deriving "on" over an explicit `false` makes turning it off a no-op, which is what
    // every List does (they all carry `listItemHeight`).
    const showAdvanced = (data: WidgetData): boolean =>
        data.showAdvanced === undefined || data.showAdvanced === null || data.showAdvanced === ''
            ? advancedFields.some(field => fieldIsSet(field, data))
            : !!data.showAdvanced;
    const common = attrs.find(group => group.name === 'common');
    const groups = attrs.map(group => {
        const withShared = group === common ? { ...group, fields: [...shared, ...group.fields] } : group;
        if (!advanced.has(group.name)) {
            return withShared;
        }
        const own = typeof group.hidden === 'function' ? group.hidden : undefined;
        return {
            ...withShared,
            hidden: (data: WidgetData, index: number): boolean => !showAdvanced(data) || (own ? own(data, index) : false),
        };
    });
    return {
        id,
        visSet: 'vis2-materialdesign',
        visSetLabel: 'Material Design',
        visSetColor: setColor,
        visName: name,
        visHelp: `widgetHelp_${id.replace('tplVis2-materialdesign-', '')}`,
        visPrev: '',
        visAttrs: common ? groups : [{ name: 'common', fields: shared }, ...groups],
    };
}

export type DesignStyle = 'legacy' | 'material3';

// Module-level: designStyle() is called synchronously from ~30 widgets and cannot await a socket.
export const DEFAULT_DESIGN_STYLE_OID = 'vis2-materialdesign.0.designStyle';
export const PROJECT_DESIGN_STYLE_CACHE_KEY = 'mdw.projectDesignStyle';

// The socket answer arrives after the first paint, so a widget on `Project default` would render
// legacy and only then switch — visible as a flash on every panel load. The last value seen in this
// browser is the best guess available before the socket answers; a value changed elsewhere is
// corrected as soon as onProjectDesignStyleChanged fires.
function cachedProjectDesignStyle(): DesignStyle {
    try {
        return window.localStorage?.getItem(PROJECT_DESIGN_STYLE_CACHE_KEY) === 'material3' ? 'material3' : 'legacy';
    } catch {
        return 'legacy'; // private mode / storage blocked
    }
}

let projectDesignStyle: DesignStyle = cachedProjectDesignStyle();

export function setProjectDesignStyle(value: ioBroker.StateValue | undefined): void {
    projectDesignStyle = value === 'material3' ? 'material3' : 'legacy';
    try {
        window.localStorage?.setItem(PROJECT_DESIGN_STYLE_CACHE_KEY, projectDesignStyle);
    } catch {
        // Nothing to do — the next load just falls back to legacy again.
    }
}

export function designStyle(data: Record<string, unknown> | null | undefined): DesignStyle {
    const value = data?.designStyle;
    return value === 'material3' || value === 'legacy' ? value : projectDesignStyle;
}

// Only ever called for the Material 3 case — every caller guards with its own `isM3`, and no CSS
// selects a legacy class. The dark flag decides which token block applies.
export function designStyleClasses(_data: Record<string, unknown> | null | undefined, isDark: boolean): string {
    return isDark ? 'mdw-style-material3 mdw-dark' : 'mdw-style-material3';
}

// The caller's <input> is stretched over the whole control, which is what keeps the target >= 24 px (WCAG 2.5.8).
export function m3Switch(options: {
    on: boolean;
    input: React.ReactNode;
    trackOn?: string;
    trackOff?: string;
    thumbOn?: string;
    thumbOff?: string;
    disabled?: boolean;
    filter?: string;
    /** M3 "switch with icons": a check mark inside the selected handle. Off by default. */
    icon?: boolean;
    margin?: number;
    rootProps?: React.HTMLAttributes<HTMLDivElement>;
}): React.JSX.Element {
    const { on, input, trackOn, trackOff, thumbOn, thumbOff, disabled, filter, icon, margin, rootProps } = options;
    const motion = 'var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-emphasized-decelerate)';
    return (
        <div
            aria-checked={on}
            className="materialdesign-md3-switch"
            role="switch"
            {...rootProps}
            style={{
                filter,
                flex: '0 0 auto',
                height: 32,
                marginLeft: margin,
                marginRight: margin,
                opacity: disabled ? 0.38 : undefined,
                overflow: 'visible',
                position: 'relative',
                width: 52,
                ...rootProps?.style,
            }}
        >
            <div
                style={{
                    background: on ? trackOn || 'var(--md-sys-color-primary)' : trackOff || 'var(--md-sys-color-surface-container-high)',
                    border: on ? undefined : '2px solid var(--md-sys-color-outline)',
                    borderRadius: 16,
                    boxSizing: 'border-box',
                    inset: 0,
                    position: 'absolute',
                }}
            />
            <div
                className="mdw-state-layer"
                style={{
                    borderRadius: '50%',
                    color: on ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-on-surface)',
                    height: 40,
                    left: on ? 16 : -4,
                    position: 'absolute',
                    top: -4,
                    width: 40,
                }}
            />
            <div
                className="mdw-md3-switch-handle"
                style={{
                    alignItems: 'center',
                    background: on ? thumbOn || 'var(--md-sys-color-on-primary)' : thumbOff || 'var(--md-sys-color-outline)',
                    borderRadius: '50%',
                    display: 'flex',
                    height: on ? 24 : 16,
                    justifyContent: 'center',
                    left: on ? 24 : 8,
                    position: 'absolute',
                    top: on ? 4 : 8,
                    transition: `left ${motion}, width ${motion}, height ${motion}, transform ${motion}`,
                    width: on ? 24 : 16,
                    // Scaling keeps the circle on the position the inline left/top already computed.
                    ['--mdw-switch-pressed-scale' as string]: on ? 28 / 24 : 28 / 16,
                }}
            >
                {icon && on ? (
                    <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
                        <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" fill="var(--md-sys-color-primary)" />
                    </svg>
                ) : null}
            </div>
            <span style={{ inset: 0, position: 'absolute' }}>{input}</span>
        </div>
    );
}

// Returns null when the key is not a slider key or the value would not change; the caller then
// leaves the event alone. `flipped` swaps the arrow keys for a track drawn from the right or from the
// top, so an arrow moves the fill the way it points.
export function sliderKeyValue(key: string, value: number, min: number, max: number, step: number, flipped = false): number | null {
    const unit = Number.isFinite(step) && step > 0 ? step : 1;
    const arrow = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : key === 'ArrowLeft' || key === 'ArrowDown' ? -1 : 0;
    const target = arrow ? value + (flipped ? -arrow : arrow) * unit
            : key === 'PageUp' ? value + unit * 10
                : key === 'PageDown' ? value - unit * 10
                    : key === 'Home' ? min
                        : key === 'End' ? max
                            : null;
    if (target === null) return null;
    // Snap to the step grid measured from `min`, then round away binary-float noise.
    const snapped = key === 'Home' || key === 'End' ? target : min + Math.round((target - min) / unit) * unit;
    const next = Math.round(Math.min(max, Math.max(min, snapped)) * 1e6) / 1e6;
    return next === value ? null : next;
}

// vis-2 expands an indexed group from 0 to the count INCLUSIVE and puts the clone, delete and add
// buttons on that last group, so hiding the group takes the only way to add an entry with it (a
// typed count dispatches no `recalculateFields` and rebuilds nothing). Hiding its fields instead
// leaves the group as the add bar and keeps the count meaning the number of entries.
export function indexedFields(
    fields: readonly RxWidgetInfoAttributesField[],
    count: (data: WidgetData) => number,
): RxWidgetInfoAttributesField[] {
    const entryFields = fields.map(field => {
        // A field's own `hidden` is kept only in its function form; none of these groups uses the
        // string form, which only the editor can evaluate.
        const own = typeof field.hidden === 'function' ? field.hidden : undefined;
        return {
            ...field,
            hidden: (data: WidgetData, index: number): boolean => index >= count(data) || !!own?.(data, index),
        };
    });
    // The add bar carries no editable field, and the editor ticks its checkbox anyway: adding an
    // entry writes a null for every field of the group that follows it. Opening it would show an
    // empty box, so it says what it is instead.
    return [
        ...entryFields,
        {
            name: 'addBarHint',
            type: 'help',
            text: 'indexedAddHint',
            hidden: (data: WidgetData, index: number): boolean => index < count(data),
        },
    ];
}

// Older editor builds keep the base name and expose the row as `field.index`; support both shapes.
export function iconFieldDataKey(name: string, field: { name?: string; index?: number }): string {
    const fieldName = field.name ?? name;
    return field.index === undefined || fieldName !== name ? fieldName : `${fieldName}${field.index}`;
}

export function iconField(name: string, label: string, def?: string): RxWidgetInfoAttributesField {
    return {
        type: 'custom',
        name,
        label,
        default: def,
        component: (field, data, onDataChange, props) => {
            const pickerTexts: PickerTexts = {
                adapter: VisWidget.t('iconPickerAdapter'),
                cancel: VisWidget.t('iconPickerCancel'),
                choose: VisWidget.t('iconPickerChoose'),
                chooseEllipsis: VisWidget.t('iconPickerChooseEllipsis'),
                clear: VisWidget.t('iconPickerClear'),
                empty: VisWidget.t('iconPickerEmpty'),
                file: VisWidget.t('iconPickerFile'),
                icon: VisWidget.t('iconPickerIcon'),
                loading: VisWidget.t('iconPickerLoading'),
                preview: VisWidget.t('iconPickerPreview'),
                search: VisWidget.t('iconPickerSearch'),
                up: VisWidget.t('iconPickerUp'),
            };
            const indexedField = field as { name?: string; index?: number };
            const key = iconFieldDataKey(name, indexedField);
            const rec = data as Record<string, unknown>;
            const ctx = (props as { context?: { socket?: PickerSocket; theme?: PickerTheme } })?.context;
            return (
                <IconFilePicker
                    label={VisWidget.t(label)}
                    // The editor merges what this gets into EVERY selected widget, so it carries
                    // the changed keys only - a whole data object would clone this widget onto them.
                    onChange={value =>
                        onDataChange(changedKeys(markTouchedIn({ ...rec, [key]: value }, key), rec))
                    }
                    socket={ctx?.socket}
                    texts={pickerTexts}
                    theme={ctx?.theme}
                    value={stringValue(rec[key])}
                />
            );
        },
    };
}

export { DEFAULT_DARK_THEME_OID, themeNameAliases, themeStateId, type ThemeType } from './themeKeys';

export function editorDialogPalette(start: Element | null): { surface: string; text: string; secondaryText: string } {
    let current = start;
    while (current) {
        const style = window.getComputedStyle(current);
        if (style.backgroundColor && style.backgroundColor !== 'transparent' && !/rgba\([^)]*,\s*0(?:\.0+)?\)/.test(style.backgroundColor)) {
            const channels = style.backgroundColor.match(/[\d.]+/g)?.slice(0, 3).map(Number);
            const dark = !!channels && (channels[0] * 299 + channels[1] * 587 + channels[2] * 114) / 1000 < 128;
            return {
                surface: style.backgroundColor,
                text: style.color || (dark ? '#fff' : 'rgba(0, 0, 0, 0.87)'),
                secondaryText: dark ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
            };
        }
        current = current.parentElement;
    }
    return { surface: '#fff', text: 'rgba(0, 0, 0, 0.87)', secondaryText: 'rgba(0, 0, 0, 0.6)' };
}

function UseThemeButton(props: { entries: Array<{ type: ThemeType; entry: ThemeEntry }>; data: Record<string, unknown>; onDataChange: (data: Record<string, unknown>) => void }): React.JSX.Element {
    const dialogRef = React.useRef<HTMLDialogElement>(null);
    const titleId = React.useId();
    const descriptionId = React.useId();
    const close = (): void => dialogRef.current?.close();
    const open = (event: React.MouseEvent<HTMLButtonElement>): void => {
        const dialog = dialogRef.current;
        if (!dialog || dialog.open) return;
        const palette = editorDialogPalette(event.currentTarget.parentElement);
        dialog.style.setProperty('--mdw-editor-dialog-surface', palette.surface);
        dialog.style.setProperty('--mdw-editor-dialog-text', palette.text);
        dialog.style.setProperty('--mdw-editor-dialog-secondary-text', palette.secondaryText);
        dialog.showModal();
    };
    const apply = (): void => {
        const next = { ...props.data };
        props.entries.forEach(({ type, entry }) => {
            const value = `var(${cssVariable(type, entry.id)})`;
            next[entry.desc] = value;
            Object.keys(next).filter(key => new RegExp(`^${entry.desc}\\d+$`).test(key)).forEach(key => { next[key] = value; });
        });
        props.onDataChange(next);
        close();
    };
    return <>
        <button className="mdw-editor-button mdw-editor-button--outlined mdw-editor-button--field" onClick={open} title={VisWidget.t('useTheme')} type="button">{VisWidget.t('useThemeButton')}</button>
        <dialog aria-describedby={descriptionId} aria-labelledby={titleId} className="mdw-editor-dialog" onClick={event => { if (event.target === event.currentTarget) close(); }} ref={dialogRef}>
            <div className="mdw-editor-dialog__paper">
                <h2 className="mdw-editor-dialog__title" id={titleId}>{VisWidget.t('useTheme')}</h2>
                <div className="mdw-editor-dialog__content"><p id={descriptionId}>{VisWidget.t('all colors, fonts and font sizes of the widget will be overridden - do you want to continue?')}</p></div>
                <div className="mdw-editor-dialog__actions">
                    <button className="mdw-editor-button mdw-editor-button--text" onClick={close} type="button">{VisWidget.t('cancel')}</button>
                    <button autoFocus className="mdw-editor-button mdw-editor-button--contained" onClick={apply} type="button">{VisWidget.t('ok')}</button>
                </div>
            </div>
        </dialog>
    </>;
}

function themeFields(widgetName: string): RxWidgetInfo['visAttrs'][number]['fields'] {
    const entries = themeEntries(widgetName);
    return [
        {
            type: 'custom',
            name: 'useTheme',
            label: 'useTheme',
            noBinding: true,
            component: (_field, data, onDataChange) => <UseThemeButton entries={entries} data={data} onDataChange={onDataChange} />,
        },
        ...Object.entries(themeKeyDefaults(widgetName)).map(([name, value]) => ({ name, type: 'id' as const, default: value, hidden: () => true })),
    ];
}

// visAttrs defaults are schema-only: VIS2 subscribes from keys present in SAVED data, and the
// hidden-only `theme` group never gets written, so this default has to be applied by our reader.
export function darkThemeOid(data: Record<string, unknown> | null | undefined): string {
    return stringValue(data?.__mdwThemeDark, DEFAULT_DARK_THEME_OID);
}

// The state carries three settings, not a boolean: `auto` follows VIS2's own theme so a light
// view stops getting dark widgets from a state nobody touched. Booleans stay valid — installs
// created before this and every script writing true/false keep working unchanged.
export function resolveDarkTheme(value: ioBroker.StateValue | undefined, themeType: string | undefined): boolean {
    if (value === true || value === 'true' || value === 'dark') return true;
    if (value === false || value === 'false' || value === 'light') return false;
    return themeType === 'dark';
}

// The classic style was drawn for a light page: its text defaults are dark, and where the widget
// paints no surface of its own the text sits straight on the vis-2 page. With vis-2 in dark mode
// those defaults measured 1:1 against the page — invisible, not just weak. These two give the
// default a classic text takes when the user set no color of their own — it follows the theme, the
// same way `legacySurface` below makes a card, a drawer or a dropdown follow it. An explicitly
// configured color still wins before any of them is consulted.
// Classic paints its own surfaces (card, drawer, dropdown, table card) and its own hairlines. Both
// were fixed light, so on a dark page a card stayed a white island and every outlined control lost
// its border against the background. They follow the theme now; the light values are the ones the
// style always had.
// The classic accent blue was picked against a white page; on the dark surfaces it drops to 3.3:1,
// so the dark theme takes the lighter tint of the same blue.
export function legacyAccent(isDark: boolean): string {
    return isDark ? '#8ab4e8' : '#44739e';
}

export function legacySurface(isDark: boolean): string {
    return isDark ? '#1e1e1e' : '#fff';
}

// `field` is the heavier line an outlined input or select draws, `subtle` the hairline of a card
// edge or a divider.
export function legacyOutline(isDark: boolean, field = false): string {
    if (field) return isDark ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.24)';
    return isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.12)';
}
export function legacyInk(isDark: boolean): string {
    return isDark ? '#fff' : '#000';
}

export function legacyInkMuted(isDark: boolean): string {
    return isDark ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.54)';
}

const THEME_KEY = /^__mdwTheme_(?:colors|fonts|fontSizes)_.+_\d+(?:_dark)?$/;

// vis-2 drops up to two trailing digits before it looks a data key up among the declared fields, so
// it never matches `__mdwTheme_…_<index>` and never subscribes the light, font and font-size states.
export function themeStateIds(data: Record<string, unknown> | null | undefined): string[] {
    if (!data) return [];
    const ids = Object.keys(data)
        .filter(key => THEME_KEY.test(key))
        .map(key => data[key])
        .filter((id): id is string => typeof id === 'string' && !!id.trim());
    return [...new Set(ids)];
}

export function applyThemeVariables(target: HTMLElement | null | undefined, data: Record<string, unknown>, values: Record<string, ioBroker.StateValue> | undefined): void {
    // The variables go on the WIDGET element, not on document.documentElement. Every widget writes
    // the same variable names, so a page-wide write means the widget that rendered last decides the
    // colors for all of them — two widgets on one view resolving `dark` differently used to fight
    // over the whole page. On our own element they still reach the entire widget subtree by
    // inheritance, and nothing outside it.
    // `target` is null during the vis-2 server-side prerender and before the first mount; `data`
    // may be null there too (the unguarded Object.keys(null) threw "cannot call visUtils").
    if (!target || !data || !values) return;
    themeVariableValues(data, values).forEach(({ type, value }, variable) => {
        // Font sizes carry no unit in the theme state; without 'px' a var() resolves to a unitless number and is ignored.
        target.style.setProperty(variable, type === 'fontSizes' ? `${value}px` : String(value));
    });
}

function themeVariableValues(data: Record<string, unknown>, values: Record<string, ioBroker.StateValue>): Map<string, { type: ThemeType; value: ioBroker.StateValue }> {
    const dark = darkThemeOid(data);
    const isDark = values[`${dark}.val`] === true || values[`${dark}.val`] === 'true';
    const result = new Map<string, { type: ThemeType; value: ioBroker.StateValue }>();
    Object.keys(data).filter(key => key.startsWith('__mdwTheme_') && !key.endsWith('_dark')).forEach(key => {
        const stateId = data[isDark && data[`${key}_dark`] ? `${key}_dark` : key];
        const value = typeof stateId === 'string' ? values[`${stateId}.val`] : undefined;
        const parts = key.match(/^__mdwTheme_(colors|fonts|fontSizes)_(.+)_\d+$/);
        if (!parts || value === undefined || value === null) return;
        result.set(cssVariable(parts[1] as ThemeType, decodeThemeId(parts[2])), { type: parts[1] as ThemeType, value });
    });
    return result;
}

const THEME_VAR = /^var\((--materialdesign-widget-theme-[^),\s]+)\)$/;

// A canvas reads no CSS variables: chart.js turned a var() fill into black and a var() font into
// 10px sans-serif. An unresolved one is dropped so the widget's own default applies instead.
export function resolveThemeVars(data: Record<string, unknown> | null | undefined, values: Record<string, ioBroker.StateValue> | undefined): Record<string, unknown> {
    if (!data) return {};
    const theme = themeVariableValues(data, values ?? {});
    const result = { ...data };
    Object.entries(data).forEach(([key, value]) => {
        const variable = typeof value === 'string' ? value.match(THEME_VAR)?.[1] : undefined;
        if (!variable) return;
        const resolved = theme.get(variable);
        if (resolved) result[key] = resolved.value;
        else delete result[key];
    });
    return result;
}

export const M3_SCHEME_OID = 'vis2-materialdesign.0.colors.md3Scheme';

// Kept in sync by hand with `M3_ROLES` in src-admin/src/m3scheme.ts; `m3scheme.test.ts` asserts they agree.
export const M3_TOKEN_ROLES = ['primary', 'on-primary', 'primary-container', 'on-primary-container', 'secondary', 'secondary-container', 'on-secondary-container',
    'tertiary', 'error', 'surface', 'surface-container-low', 'surface-container', 'surface-container-high', 'on-surface', 'on-surface-variant',
    'outline', 'outline-variant', 'scrim'] as const;

export const M3_FONT_OID = 'vis2-materialdesign.0.fonts.md3Font';

export function m3SeedOids(): string[] {
    return [M3_SCHEME_OID, M3_FONT_OID];
}

export function parseColor(color: string): [number, number, number] | undefined {
    const hex = color.trim().match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
    if (hex) {
        const full = hex.length <= 4 ? hex.replace(/./g, char => char + char) : hex;
        return [0, 2, 4].map(index => parseInt(full.substr(index, 2), 16)) as [number, number, number];
    }
    const rgb = color.trim().match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
    return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : undefined;
}

export function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
    const luminance = (rgb: [number, number, number]): number => {
        const [r, g, blue] = rgb.map(part => { const value = part / 255; return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
    };
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
}

// For an arbitrary user-picked colour (calendar event, chart data label), which no palette pairs.
const ON_LIGHT = '#ffffff';
const ON_DARK = '#1d1b20'; // = --md-sys-color-on-surface, M3's darkest baseline on-color

export function m3OnColor(color: string): string | undefined {
    const rgb = parseColor(color);
    if (!rgb) return undefined; // named colors / gradients: leave the caller's fallback alone rather than guess
    return contrastRatio(rgb, parseColor(ON_LIGHT)!) >= contrastRatio(rgb, parseColor(ON_DARK)!) ? ON_LIGHT : ON_DARK;
}

function alpha(color: string): number {
    const c = color.trim();
    const hex = /^#[0-9a-f]+$/i.test(c) ? c.slice(1) : '';
    if (hex.length === 4) return parseInt(hex[3] + hex[3], 16) / 255;
    if (hex.length === 8) return parseInt(hex.slice(6), 16) / 255;
    const args = c.match(/^rgba?\((.*)\)$/i)?.[1].split(/[\s,/]+/).filter(Boolean) ?? [];
    if (args.length < 4) return 1;
    return args[3].endsWith('%') ? parseFloat(args[3]) / 100 : parseFloat(args[3]);
}

/** Text color for a surface filled with `background`; `undefined` when it cannot be told. */
// A translucent fill shows the page through, which no color here can know, so the caller's fallback applies.
// Known limit: named colors are not resolved either.
export function inkOn(background: string): string | undefined {
    if (background === 'var(--md-sys-color-primary)') return 'var(--md-sys-color-on-primary)';
    return alpha(background) < 1 ? undefined : m3OnColor(background);
}

// A role name is written into a CSS custom property name and the JSON comes from a writable state.
const ROLE_NAME = /^[a-z][a-z-]*$/;
const HEX_COLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;

/** One `{ light, dark }` pair of role→color maps, or `undefined` if the state does not hold one. */
export function parseM3Scheme(raw: ioBroker.StateValue | undefined): { light: Record<string, string>; dark: Record<string, string> } | undefined {
    if (typeof raw !== 'string' || !raw) return undefined;
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { return undefined; }
    if (!parsed || typeof parsed !== 'object') return undefined;
    const side = (value: unknown): Record<string, string> => value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([role, color]) => ROLE_NAME.test(role) && typeof color === 'string' && HEX_COLOR.test(color)) as [string, string][])
        : {};
    return { light: side((parsed as Record<string, unknown>).light), dark: side((parsed as Record<string, unknown>).dark) };
}

// Deliberately not the `--md-sys-*` tokens: those are declared ON the widget root, where an
// element-level declaration beats anything inherited from `html`.
export function applyM3SeedVariables(values: Record<string, ioBroker.StateValue | undefined> | undefined): void {
    if (typeof document === 'undefined' || !values) return;
    const set = (variable: string, value: string | undefined): void => {
        if (value) document.documentElement.style.setProperty(variable, value);
        else document.documentElement.style.removeProperty(variable);
    };
    const scheme = parseM3Scheme(values[`${M3_SCHEME_OID}.val`]);
    // Both blocks are rewritten together; a partial scheme leaves dark on the baseline while light follows the seed.
    M3_TOKEN_ROLES.forEach(role => {
        set(`--mdw-seed-${role}`, scheme?.light[role]);
        set(`--mdw-seed-${role}-dark`, scheme?.dark[role]);
    });
    const font = values[`${M3_FONT_OID}.val`];
    set('--mdw-seed-font', typeof font === 'string' && font ? font : undefined);
}

const BaseVisWidget: typeof VisRxWidget<BaseRxData, WidgetState> = window.visRxWidget;

export class VisWidget extends BaseVisWidget {
    renderPreview?(values: PresetValues): React.JSX.Element;

    // VIS2's own subscription discovery only looks at keys present in saved data (see darkThemeOid).
    private darkThemeSubscribed: string[] = [];
    private darkThemeSetting: ioBroker.StateValue | undefined;

    private themeSubscribed: string[] = [];
    private themeValues: Record<string, ioBroker.StateValue | undefined> = {};

    private m3SeedSubscribed = false;
    private m3SeedValues: Record<string, ioBroker.StateValue | undefined> = {};

    private resolvedStyle: DesignStyle = 'legacy';
    private projectStyleSubscribed = false;
    private previewSource?: PreviewSource;

    // The one write path of a widget with a widget-wide `readOnly`: a handler that forgot its own
    // check, or one still open when read only switched on, writes nothing.
    writeState(oid: string, value: ioBroker.StateValue): void {
        if (!this.writeBlocked()) setStateValue(this.props, oid, value);
    }

    // Also the guard of a SliderWriter, whose queued value may go out after read only switched on.
    readonly writeBlocked = (): boolean => isReadOnly((this.state?.rxData ?? {}) as { readOnly?: unknown });

    private subscribeM3Seeds(): void {
        this.m3SeedSubscribed = true;
        m3SeedOids().forEach(seedOid => {
            this.props.context.socket.subscribeState(seedOid, this.onM3SeedChanged).catch((e: unknown) => console.error(`Cannot subscribe on ${seedOid}: ${String(e)}`));
        });
    }

    private onProjectDesignStyleChanged = (_id: string, state: ioBroker.State | null | undefined): void => {
        // Every mounted widget gets this callback, so the module-level value is set unconditionally.
        setProjectDesignStyle(state?.val);
        const resolved = designStyle(this.state?.rxData as unknown as Record<string, unknown> | undefined);
        if (resolved === this.resolvedStyle) return;
        this.resolvedStyle = resolved;
        if (resolved === 'material3' && !this.m3SeedSubscribed) this.subscribeM3Seeds();
        this.forceUpdate();
    };

    private onDarkThemeChanged = (_id: string, state: ioBroker.State | null | undefined): void => {
        const before = this.isDarkTheme();
        this.darkThemeSetting = state?.val;
        if (this.isDarkTheme() !== before) {
            this.forceUpdate();
        }
    };

    private onM3SeedChanged = (id: string, state: ioBroker.State | null | undefined): void => {
        const key = `${id}.val`;
        if (this.m3SeedValues[key] !== state?.val) {
            this.m3SeedValues = { ...this.m3SeedValues, [key]: state?.val };
            this.forceUpdate();
        }
    };

    private onThemeStateChanged = (id: string, state: ioBroker.State | null | undefined): void => {
        const key = `${id}.val`;
        if (this.themeValues[key] !== state?.val) {
            this.themeValues = { ...this.themeValues, [key]: state?.val };
            this.forceUpdate();
        }
    };

    private resubscribe(current: readonly string[], next: readonly string[], handler: (id: string, state: ioBroker.State | null | undefined) => void): string[] {
        const removed = current.filter(id => !next.includes(id));
        const added = next.filter(id => !current.includes(id));
        // Read the socket only when there is work: a widget unmounted before mounting has no context.
        // Unsubscribe per id: given an array, socket-client tells the server to drop the WHOLE array
        // once any id in it lost its last callback, cutting off ids other widgets still listen to.
        removed.forEach(id => this.props.context.socket.unsubscribeState(id, handler));
        // Subscribe as one list, never per id: each call is one getStates request and one render.
        if (added.length) {
            this.props.context.socket.subscribeState(added, handler).catch((e: unknown) => console.error(`Cannot subscribe on ${added.join(', ')}: ${String(e)}`));
        }
        return [...next];
    }

    private subscribeStates(rxData: Record<string, unknown> | undefined): void {
        const dark = darkThemeOid(rxData);
        this.darkThemeSubscribed = this.resubscribe(this.darkThemeSubscribed, dark ? [dark] : [], this.onDarkThemeChanged);
        this.themeSubscribed = this.resubscribe(this.themeSubscribed, themeStateIds(rxData), this.onThemeStateChanged);
    }

    // Editing the dark-theme state or switching the widget to Material 3 in the editor used to
    // leave both subscriptions as they were until the page was reloaded.
    onRxDataChanged(prevRxData: typeof this.state.rxData): void {
        super.onRxDataChanged?.(prevRxData);
        const rxData = this.state?.rxData as unknown as Record<string, unknown> | undefined;
        this.subscribeStates(rxData);
        this.resolvedStyle = designStyle(rxData);
        if (this.resolvedStyle === 'material3' && !this.m3SeedSubscribed) {
            this.subscribeM3Seeds();
        }
    }

    componentDidMount(): void {
        super.componentDidMount();
        const rxData = this.state?.rxData as unknown as Record<string, unknown> | undefined;
        this.subscribeStates(rxData);
        this.projectStyleSubscribed = true;
        this.props.context.socket.subscribeState(DEFAULT_DESIGN_STYLE_OID, this.onProjectDesignStyleChanged).catch((e: unknown) => console.error(`Cannot subscribe on ${DEFAULT_DESIGN_STYLE_OID}: ${String(e)}`));
        this.resolvedStyle = designStyle(rxData);
        if (this.resolvedStyle === 'material3') {
            this.subscribeM3Seeds();
        }
        this.applyTheme();
        if (this.renderPreview) {
            this.previewSource = {
                renderPreview: values => this.renderPreview!(values),
                element: () => this.refService?.current ?? null,
            };
            previewSources.set(this.props.id, this.previewSource);
        }
    }

    // Writing CSS variables is a DOM side effect, so it runs after the commit — not from render(),
    // where React is free to call it twice or throw the result away.
    componentDidUpdate(prevProps: typeof this.props, prevState: typeof this.state): void {
        super.componentDidUpdate?.(prevProps, prevState);
        this.applyTheme();
    }

    private themeStateValues(rxData: Record<string, unknown>): Record<string, ioBroker.StateValue> {
        return { ...this.themeValues, ...this.state.values, [`${darkThemeOid(rxData)}.val`]: this.isDarkTheme() };
    }

    // For widgets that paint on a canvas, where the CSS variables applyTheme() writes never arrive.
    protected themedData(): Record<string, unknown> {
        const rxData = this.state.rxData as unknown as Record<string, unknown>;
        return resolveThemeVars(rxData, this.themeStateValues(rxData));
    }

    private applyTheme(): void {
        const rxData = this.state?.rxData as unknown as Record<string, unknown> | undefined;
        if (!rxData) return;
        applyThemeVariables(this.refService?.current, rxData, this.themeStateValues(rxData));
        // The M3 seeds stay on document.documentElement on purpose (see applyM3SeedVariables): they
        // must lose to the `--md-sys-*` tokens each widget root declares. They also come from one
        // shared state, so every widget writes the same values and cannot fight over them.
        if (this.m3SeedSubscribed && designStyle(rxData) === 'material3') applyM3SeedVariables(this.m3SeedValues);
    }

    componentWillUnmount(): void {
        // a newer widget with the same id may have registered since
        if (previewSources.get(this.props.id) === this.previewSource) previewSources.delete(this.props.id);
        // A widget can be unmounted without ever having reached componentDidMount.
        if (this.projectStyleSubscribed) {
            this.props.context.socket.unsubscribeState(DEFAULT_DESIGN_STYLE_OID, this.onProjectDesignStyleChanged);
        }
        this.darkThemeSubscribed = this.resubscribe(this.darkThemeSubscribed, [], this.onDarkThemeChanged);
        this.themeSubscribed = this.resubscribe(this.themeSubscribed, [], this.onThemeStateChanged);
        if (this.m3SeedSubscribed) {
            m3SeedOids().forEach(seedOid => this.props.context.socket.unsubscribeState(seedOid, this.onM3SeedChanged));
        }
        super.componentWillUnmount?.();
    }

    protected isDarkTheme(): boolean {
        return resolveDarkTheme(this.darkThemeSetting, this.props.context?.themeType);
    }
}

export type RenderProps = RxRenderWidgetProps;

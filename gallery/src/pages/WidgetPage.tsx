import type { RxWidgetInfo } from '@iobroker/types-vis-2';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { type CatalogEntry, type Variant, catalogEntry } from '../catalog/catalog';
import { FieldControls } from '../controls/FieldControls';
import { currentLang, translate } from '../runtime/i18n';
import { type GalleryRuntime, hostRuntime } from '../runtime/runtime';
import { loadWidget, widgetIndex } from '../runtime/widgets';
import { defaultData, subscribedIds } from '../runtime/widgetInfo';
import { type GalleryQuery, type Viewport, routeHash } from '../state';
import { Card } from '../ui/Card';
import { FilterChips } from '../ui/FilterChips';
import { SegmentedButton } from '../ui/SegmentedButton';
import { Sheet } from '../ui/Sheet';
import { Tabs } from '../ui/Tabs';
import { useWindowClass } from '../ui/useWindowClass';
import { VIEWS } from '../views/views';
import { SIZE_MAX, SIZE_MIN, type StageSize, parseDatapointInput, parseSizeInput, parseStoredData, parseStoredSize, pickVariant, sizeFromMessage } from './widgetPageLogic';
import { ViewportFrame, WidgetError, WidgetInstance, useToast } from './Stage';

const moduleByName = (name: string): string | undefined => widgetIndex.find(e => e.name === name || e.module === name)?.module;

type EntryState = { name: string; info?: RxWidgetInfo; entry?: CatalogEntry; failed?: 'unknown' | 'load' };

// Answers only for the name it was asked: after a quick switch from A to B, the slower load of A
// must not show A under the address of B.
export function useEntry(name: string): EntryState {
    const [state, setState] = useState<EntryState>({ name });
    useEffect(() => {
        const module = moduleByName(name);
        if (!module) { setState({ name, failed: 'unknown' }); return; }
        let alive = true;
        loadWidget(module).then(
            W => { if (!alive) return; const info = W.getWidgetInfo(); setState({ name, info, entry: catalogEntry(module, info) }); },
            () => { if (alive) setState({ name, failed: 'load' }); },
        );
        return () => { alive = false; };
    }, [name]);
    return state.name === name ? state : { name };
}

function EntryError({ state }: { state: EntryState }): React.JSX.Element | null {
    if (!state.failed) return null;
    return <WidgetError text={state.failed === 'unknown' ? translate('gallery_widget_unknown', state.name) : undefined} />;
}

// The clipboard API is missing outside a secure context and rejects without permission.
export async function copyText(text: string): Promise<boolean> {
    try {
        if (!navigator.clipboard) return false;
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

const DATA_KEY = 'gallery.data.';
const SIZE_KEY = 'gallery.size.';

// The stage is centred, so its edge moves half as far as its size changes: twice the pointer distance keeps the grip under the pointer.
function ResizeGrip(): React.JSX.Element {
    const drag = useRef<{ x: number; y: number; width: number; height: number }>(undefined);
    const post = (e: React.PointerEvent<HTMLSpanElement>): void => {
        const start = drag.current;
        // A plain click must not turn a full-width stage into a fixed width.
        if (!start || (e.clientX === start.x && e.clientY === start.y)) return;
        window.parent.postMessage({ type: 'gallery-size', width: start.width + 2 * (e.clientX - start.x), height: start.height + 2 * (e.clientY - start.y) }, location.origin);
    };
    return (
        <span aria-hidden className="g-resize-grip mdi mdi-arrow-top-left-bottom-right" title={translate('gallery_resize')}
            onPointerDown={e => {
                const stage = e.currentTarget.parentElement!;
                drag.current = { x: e.clientX, y: e.clientY, width: stage.offsetWidth, height: stage.offsetHeight };
                e.currentTarget.setPointerCapture(e.pointerId);
                e.preventDefault();
            }}
            onPointerMove={post}
            onPointerUp={e => { post(e); drag.current = undefined; }}
            onPointerCancel={() => { drag.current = undefined; }} />
    );
}

function SizeField({ label, value, placeholder, onCommit }: { label: string; value?: number; placeholder?: string; onCommit(value: number): void }): React.JSX.Element {
    const text = value === undefined ? '' : String(value);
    const [draft, setDraft] = useState(text);
    useEffect(() => setDraft(text), [text]);
    return (
        <label className="g-size-field">
            <span>{label}</span>
            <input max={SIZE_MAX} min={SIZE_MIN} onBlur={() => setDraft(text)} placeholder={placeholder} step={1} type="number" value={draft}
                onChange={e => { setDraft(e.target.value); const n = parseSizeInput(e.target.value); if (n !== undefined) onCommit(n); }}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
        </label>
    );
}

export const variantData = (info: RxWidgetInfo, entry: CatalogEntry, variantId?: string): Record<string, unknown> => {
    const variant = pickVariant(entry, variantId);
    return { ...defaultData(info), ...variant.data, designStyle: variant.designStyle ?? 'default' };
};

export function WidgetFrame({ name, query, runtime }: { name: string; query: GalleryQuery; runtime: GalleryRuntime }): React.JSX.Element | null {
    const loaded = useEntry(name);
    const { info, entry } = loaded;
    const shared = hostRuntime() ?? runtime;
    const [data, setData] = useState<Record<string, unknown>>();
    const [size, setSize] = useState<StageSize>();
    useEffect(() => {
        if (!info || !entry) return;
        const read = (): void => {
            let raw: string | null = null;
            let rawSize: string | null = null;
            try {
                raw = window.parent.sessionStorage.getItem(`${DATA_KEY}${entry.module}`);
                rawSize = window.parent.sessionStorage.getItem(`${SIZE_KEY}${entry.module}`);
            } catch { /* cross-origin parent: use the variant */ }
            const stored = parseStoredData(raw);
            setData(stored ?? variantData(info, entry, query.variant));
            setSize(parseStoredSize(rawSize));
        };
        read();
        window.addEventListener('storage', read);
        const onMessage = (e: MessageEvent): void => { if (e.origin === location.origin && e.source === window.parent) read(); };
        window.addEventListener('message', onMessage);
        return () => { window.removeEventListener('storage', read); window.removeEventListener('message', onMessage); };
    }, [info, entry, query.variant]);
    const autoFocus = !!(entry && pickVariant(entry, query.variant).companion?.data.autoFocus);
    useEffect(() => {
        if (!autoFocus || window.parent === window) return;
        // A frame may not take the focus from the page, where a variant chip keeps it after a click:
        // the companion's own autoFocus fails and a keyboard stays closed. The page hands the focus
        // over; a companion already mounted is focused here, a later one focuses itself.
        const take = (): void => document.querySelector<HTMLElement>('.g-frame-group input')?.focus();
        window.addEventListener('focus', take, { once: true });
        window.parent.postMessage({ type: 'gallery-focus' }, location.origin);
        return () => window.removeEventListener('focus', take);
    }, [autoFocus, query.variant]);
    if (loaded.failed) return <EntryError state={loaded} />;
    if (!info || !entry || !data) return null;
    const variant = pickVariant(entry, query.variant);
    const stage = (module: string, widgetData: Record<string, unknown>, stageSize: Variant['size'], id?: string, grip?: boolean): React.JSX.Element => (
        <div className="g-frame-stage" style={{ width: stageSize.width === 'fill' ? 'calc(100% - 32px)' : stageSize.width, height: stageSize.height }}><WidgetInstance data={widgetData} id={id} module={module} query={query} runtime={shared} size={stageSize} />{grip ? <ResizeGrip /> : null}</div>
    );
    const main = stage(entry.module, data, size ?? variant.size, undefined, true);
    const { companion } = variant;
    return <div className="g-frame-body">{companion ? <div className="g-frame-group">{stage(companion.module, { ...companion.data, designStyle: data.designStyle }, companion.size, 'companion')}{main}</div> : main}</div>;
}

export function WidgetPage({ name, query, runtime }: { name: string; query: GalleryQuery; runtime: GalleryRuntime }): React.JSX.Element | null {
    const loaded = useEntry(name);
    const { info, entry } = loaded;
    const toast = useToast();
    const [data, setData] = useState<Record<string, unknown>>();
    const [, tick] = useState(0);
    const cls = useWindowClass();
    const [sheetOpen, setSheetOpen] = useState(false);
    const [scale, setScale] = useState(1);
    const [size, setSize] = useState<StageSize>();
    useEffect(() => { if (info && entry) { setData(variantData(info, entry, query.variant)); setSize(undefined); } }, [info, entry, query.variant]);
    useEffect(() => {
        const onMessage = (e: MessageEvent): void => {
            if (e.origin !== location.origin || e.source !== document.querySelector<HTMLIFrameElement>('.g-frame')?.contentWindow) return;
            // Not while a chip was reached by keyboard: the arrow keys would end up in the field.
            if ((e.data as { type?: unknown } | null)?.type === 'gallery-focus' && !document.activeElement?.matches(':focus-visible')) (e.source as Window).focus();
            const dragged = sizeFromMessage(e.data);
            if (dragged) setSize(prev => (prev?.width === dragged.width && prev.height === dragged.height ? prev : dragged));
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, []);
    useEffect(() => {
        if (entry) for (const [id, value] of Object.entries(pickVariant(entry, query.variant).states ?? {})) runtime.store.setState(id, value);
    }, [entry, query.variant, runtime]);
    useEffect(() => {
        if (!entry || !data) return;
        try {
            sessionStorage.setItem(`${DATA_KEY}${entry.module}`, JSON.stringify(data));
            if (size) sessionStorage.setItem(`${SIZE_KEY}${entry.module}`, JSON.stringify(size));
            else sessionStorage.removeItem(`${SIZE_KEY}${entry.module}`);
        } catch { /* the frame falls back to the variant */ }
        document.querySelector<HTMLIFrameElement>('.g-frame')?.contentWindow?.postMessage('gallery-data', location.origin);
    }, [entry, data, size]);
    const ids = useMemo(() => (info && data ? subscribedIds(info, data).filter(id => id.startsWith('0_userdata.0.demo.')) : []), [info, data]);
    useEffect(() => {
        const offs = ids.map(id => runtime.store.subscribe(id, () => tick(n => n + 1)));
        return () => offs.forEach(off => off());
    }, [ids, runtime]);
    if (loaded.failed) return <EntryError state={loaded} />;
    if (!info || !entry || !data) return null;
    const lang = currentLang();
    const variant = pickVariant(entry, query.variant);
    const stageSize = size ?? variant.size;
    const device = query.vp && query.vp !== 'fit' ? query.vp : undefined;
    const json = JSON.stringify({ tpl: entry.tpl, data, style: stageSize }, null, 2);
    const toolbar = (
        <>
            {cls === 'compact' ? null : <SegmentedButton<Viewport> label={translate('gallery_viewport')} onChange={vp => { location.hash = routeHash(['widget', name], { ...query, vp }); }} options={(['fit', 'phone', 'tablet', 'desktop'] as const).map(vp => ({ value: vp, label: translate(`gallery_viewport_${vp}`) }))} value={query.vp ?? 'fit'} />}
            {cls !== 'compact' && device && scale < 1 ? <span className="g-scale">{translate('gallery_scale', String(Math.round(scale * 100)))}</span> : null}
            <SizeField label={translate('gallery_width')} onCommit={width => setSize({ ...stageSize, width })} placeholder={translate('gallery_size_fill')} value={stageSize.width === 'fill' ? undefined : stageSize.width} />
            <SizeField label={translate('gallery_height')} onCommit={height => setSize({ ...stageSize, height })} value={stageSize.height} />
            <button aria-label={translate('gallery_reset_variant')} className="g-icon-button mdi mdi-restore" onClick={() => { setData(variantData(info, entry, query.variant)); setSize(undefined); }} type="button" />
            <button aria-label={translate('gallery_copy_json')} className="g-icon-button mdi mdi-code-json" onClick={() => void copyText(json).then(ok => toast.show(translate(ok ? 'gallery_copied' : 'gallery_copy_failed')))} type="button" />
            {cls !== 'large' ? <button aria-label={translate('gallery_open_settings')} className="g-icon-button mdi mdi-tune" onClick={() => setSheetOpen(true)} type="button" /> : null}
        </>
    );
    const datapointTable = (
        <>
            <table className="g-datapoints"><tbody>
                {ids.map(id => (
                    <tr key={id}>
                        <th scope="row">{id.replace('0_userdata.0.demo.', '')}</th>
                        <td><input aria-label={id} defaultValue={String(runtime.store.getState(id)?.val ?? '')} key={String(runtime.store.getState(id)?.ts)} onBlur={e => {
                            const old = runtime.store.getState(id)?.val;
                            const raw = e.target.value;
                            const parsed = parseDatapointInput(old, raw);
                            if (!parsed.ok) { e.target.value = String(old ?? ''); return; }
                            runtime.store.setState(id, parsed.value);
                        }} /></td>
                    </tr>
                ))}
            </tbody></table>
            {entry.expects.length ? <><h2>{translate('gallery_expects')}</h2><ul>{entry.expects.map(e => <li key={`${e.attr}:${e.type}`}><code>{e.attr}</code>: {e.type}{e.roles.length ? ` (${e.roles.join(', ')})` : ''}</li>)}</ul></> : null}
        </>
    );
    return (
        <article className="g-widget-page">
            <header className="g-page-head">
                <h1>{entry.name}</h1>
                <a className="g-family-chip" href={routeHash(['family', entry.family], query)}>{translate(`gallery_family_${entry.family}`)}</a>
                <p>{entry.description[lang] || entry.description.en || translate('gallery_no_description')}</p>
                {entry.doc ? <a href={`https://github.com/typhosj/ioBroker.vis2-materialdesign/blob/master/doc/${lang}/widgets/${entry.doc}.md`} rel="noopener" target="_blank">{translate('gallery_doc_link')}</a> : null}
            </header>
            <FilterChips label={translate('gallery_variants')} onChange={id => { location.hash = routeHash(['widget', name], { ...query, variant: id }); }}
                options={entry.variants.map(v => ({ id: v.id, label: v.label, badge: v.designStyle === 'material3' ? 'M3' : v.designStyle === 'legacy' ? 'Classic' : undefined }))} value={variant.id} />
            <div className="g-workbench">
                <Card className="g-stage-card" toolbar={toolbar}>
                    <ViewportFrame device={device} onScale={setScale} path={['widget', name]} query={query} />
                    {variant.purpose ? <p className="g-purpose">{variant.purpose}</p> : null}
                </Card>
                <Sheet closeLabel={translate('gallery_close')} label={translate('gallery_settings')} modal={cls !== 'large'} onClose={() => setSheetOpen(false)} open={cls === 'large' || sheetOpen} side={cls === 'compact' ? 'bottom' : 'end'}>
                    <Tabs idPrefix="sheet" label={translate('gallery_settings')} tabs={[
                        { id: 'settings', label: translate('gallery_settings'), panel: <FieldControls data={data} ids={runtime.store.ids().filter(id => id.startsWith('0_userdata.0.demo.'))} info={info} onChange={(key, value) => setData(prev => ({ ...prev, [key]: value }))} views={Object.keys(VIEWS)} /> },
                        { id: 'data', label: translate('gallery_datapoints'), panel: datapointTable },
                        { id: 'code', label: translate('gallery_code'), panel: <pre className="g-code">{json}</pre> },
                    ]} />
                </Sheet>
            </div>
            {toast.element}
        </article>
    );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';

import { translate } from '../runtime/i18n';
import { type GalleryRuntime, makeContext } from '../runtime/runtime';
import { defaultData } from '../runtime/widgetInfo';
import { type WidgetClass, loadWidget } from '../runtime/widgets';
import { type GalleryQuery, type Viewport, VIEWPORTS, routeHash } from '../state';
import { GalleryView } from '../views/GalleryView';

export function WidgetInstance(props: { module: string; data: Record<string, unknown>; size: { width: number | 'fill'; height: number }; runtime: GalleryRuntime; query: GalleryQuery; left?: number; top?: number; id?: string; depth?: number; onNavigate?(view: string): void }): React.JSX.Element | null {
    const [loaded, setLoaded] = useState<{ module: string; Widget?: WidgetClass }>();
    const toast = useToast();
    const [bodyWidth, setBodyWidth] = useState(() => document.body.clientWidth - 32);
    useEffect(() => {
        if (props.size.width !== 'fill') return;
        const observer = new ResizeObserver(() => setBodyWidth(document.body.clientWidth - 32));
        observer.observe(document.body);
        return () => observer.disconnect();
    }, [props.size.width]);
    useEffect(() => {
        let alive = true;
        loadWidget(props.module).then(W => { if (alive) setLoaded({ module: props.module, Widget: W }); }, () => { if (alive) setLoaded({ module: props.module }); });
        return () => { alive = false; };
    }, [props.module]);
    // A load that finished for the previous module must not draw that widget with the new data.
    const current = loaded?.module === props.module ? loaded : undefined;
    const Widget = current?.Widget;
    const data = useMemo(() => (Widget ? { ...defaultData(Widget.getWidgetInfo()), ...props.data } : props.data), [Widget, props.data]);
    if (current && !Widget) return <WidgetError />;
    if (!Widget) return null;
    const context = makeContext(props.runtime, {
        themeType: props.query.theme,
        activeView: 'gallery',
        changeView: view => {
            if (props.onNavigate) { props.onNavigate(view); return; }
            toast.show(translate('gallery_navigate', view));
        },
        renderView: view => <GalleryView depth={(props.depth ?? 0) + 1} name={view} query={props.query} runtime={props.runtime} />,
    });
    return (
        <>
            <WidgetBoundary resetKey={data}>
                <Widget context={context} data={data} editMode={false} id={props.id ?? 'stage'} style={{ left: props.left ?? 0, top: props.top ?? 0, width: props.size.width === 'fill' ? bodyWidth : props.size.width, height: props.size.height }} tpl={Widget.getWidgetInfo().id} view="gallery" />
            </WidgetBoundary>
            {toast.element}
        </>
    );
}

export function WidgetError({ text = translate('gallery_widget_error') }: { text?: string }): React.JSX.Element {
    return (
        <div className="g-widget-error" role="alert">
            <p>{text}</p>
            <button className="g-button-tonal" onClick={() => location.reload()} type="button">{translate('gallery_reload')}</button>
        </div>
    );
}

// One widget that throws, on a value typed into the settings or on a stale chunk, must not blank the
// whole page. A change of the data tries again.
export class WidgetBoundary extends React.Component<{ resetKey: unknown; children: React.ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError(): { failed: boolean } {
        return { failed: true };
    }

    componentDidUpdate(prev: { resetKey: unknown }): void {
        if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
    }

    render(): React.ReactNode {
        return this.state.failed ? <WidgetError /> : this.props.children;
    }
}

/** A status line that hides itself after a while; its timer goes with the component. */
export function useToast(ms = 2500): { show(text: string): void; element: React.JSX.Element | null } {
    const [text, setText] = useState('');
    useEffect(() => {
        if (!text) return;
        const timer = window.setTimeout(() => setText(''), ms);
        return () => window.clearTimeout(timer);
    }, [text, ms]);
    return { show: setText, element: text ? <div className="g-toast" role="status">{text}</div> : null };
}

export type FrameScaling = 'width' | 'contain' | 'none';
type Device = Exclude<Viewport, 'fit'>;
// Card padding and page margin below the frame, so "show whole" leaves no page scroll.
const FRAME_GAP = 40;

/** A room of zero or less is not measured yet (jsdom, hidden tab) and does not constrain the scale. */
export function frameScale(mode: FrameScaling, size: { width: number; height: number }, roomWidth: number, roomHeightPx: number): number {
    if (mode === 'none') return 1;
    const limits = [1, roomWidth > 0 ? roomWidth / size.width : 1];
    if (mode === 'contain') limits.push(roomHeightPx > 0 ? roomHeightPx / size.height : 1);
    return Math.min(...limits);
}

/** Window height below the frame top; at least half the window, or a frame far down the page would shrink to nothing. */
export function roomHeight(innerHeight: number, top: number): number {
    return Math.max(innerHeight - top - FRAME_GAP, innerHeight / 2);
}

// The iframe makes window.innerWidth and media queries inside the widgets match the chosen device.
// Without a device the frame takes the card width at actual size.
export function ViewportFrame({ path, query, device, scaling = 'width', onScale }: { path: string[]; query: GalleryQuery; device?: Device; scaling?: FrameScaling; onScale?(scale: number): void }): React.JSX.Element {
    const outer = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const [room, setRoom] = useState(() => roomHeight(window.innerHeight, 0));
    const size = device ? VIEWPORTS[device] : undefined;
    useEffect(() => {
        if (!size) return;
        const update = (): void => {
            const el = outer.current;
            const height = roomHeight(window.innerHeight, el ? el.getBoundingClientRect().top + window.scrollY : 0);
            const next = el ? frameScale(scaling, size, el.clientWidth, height) : 1;
            setRoom(height);
            setScale(next);
            onScale?.(next);
        };
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, [size, scaling, onScale]);
    const src = `${location.pathname}${routeHash(['frame', ...path], query)}`;
    if (!size) {
        return <div className="g-frame-outer" ref={outer}><iframe className="g-frame" src={src} style={{ width: '100%', height: '70vh' }} title={translate('gallery_stage')} /></div>;
    }
    const outerStyle: React.CSSProperties = scaling === 'none' ? { height: Math.min(size.height, room), overflow: 'auto' } : { height: size.height * scale };
    return (
        <div className="g-frame-outer" ref={outer} style={outerStyle}>
            <div className="g-frame-fit" style={{ width: size.width * scale, height: size.height * scale }}>
                <iframe className="g-frame" src={src} style={{ width: size.width, height: size.height, transform: `scale(${scale})` }} title={translate('gallery_stage')} />
            </div>
        </div>
    );
}

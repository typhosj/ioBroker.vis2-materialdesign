import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import MaterialDesignGridViews from './MaterialDesignGridViews';
import MaterialDesignMasonryViews from './MaterialDesignMasonryViews';

function fixture<T>(value: unknown): T { return value as T; }

// The widget measures itself through a ResizeObserver; the tests set the measured width directly.
function widget<T extends MaterialDesignGridViews | MaterialDesignMasonryViews>(
    Kind: new (props: never) => T,
    rxData: Record<string, unknown>,
    width: number,
    values: Record<string, unknown> = {},
): T {
    const instance = new Kind(fixture<never>({ context: {} }));
    instance.state = fixture<typeof instance.state>({ rxData, values });
    (instance as unknown as { width: number }).width = width;
    // Embedding a child view is vis-2's job; the tests only care about the box around it.
    (instance as unknown as { getWidgetView: (view: string) => React.JSX.Element }).getWidgetView = view => <span>{view}</span>;
    return instance;
}

function markup(instance: MaterialDesignGridViews | MaterialDesignMasonryViews): string {
    return renderToStaticMarkup(instance.renderWidgetBody(fixture<Parameters<MaterialDesignGridViews['renderWidgetBody']>[0]>({ id: 'w1' })));
}

describe('per-view resolution bounds', () => {
    const data = {
        countViews: 1,
        View0: 'phoneOnly',
        visibleResolutionLessThan0: 800,
        visibleResolutionGreaterThan0: 400,
    };

    it('hides the view outside its width range and shows it inside', () => {
        expect(markup(widget(MaterialDesignGridViews, data, 600))).toContain('display:block');
        expect(markup(widget(MaterialDesignGridViews, data, 900))).toContain('display:none');
        expect(markup(widget(MaterialDesignGridViews, data, 300))).toContain('display:none');
    });

    it('treats an empty bound as no bound', () => {
        const openEnded = { countViews: 1, View0: 'wide', visibleResolutionGreaterThan0: 400, visibleResolutionLessThan0: '' };
        expect(markup(widget(MaterialDesignGridViews, openEnded, 4000))).toContain('display:block');
    });
});

describe('per-view visibility condition', () => {
    // The condition that holds SHOWS the view. It used to be read negated, which made every
    // "== value" configuration do the exact opposite of what the field promises.
    const data = { countViews: 1, View0: 'onlyWhenOne', visibilityOid0: 'x.0.mode', visibilityConditionValue0: '1' };

    it('shows the view while the condition holds and hides it otherwise', () => {
        expect(markup(widget(MaterialDesignGridViews, data, 1200, { 'x.0.mode.val': 1 }))).toContain('display:block');
        expect(markup(widget(MaterialDesignGridViews, data, 1200, { 'x.0.mode.val': 2 }))).toContain('display:none');
    });

    it('applies the chosen operator, not just equality', () => {
        const greater = { ...data, visibilityCondition0: '>' };
        expect(markup(widget(MaterialDesignGridViews, greater, 1200, { 'x.0.mode.val': 5 }))).toContain('display:block');
        expect(markup(widget(MaterialDesignGridViews, greater, 1200, { 'x.0.mode.val': 0 }))).toContain('display:none');
    });

    it('leaves a view without a visibility object visible', () => {
        expect(markup(widget(MaterialDesignGridViews, { countViews: 1, View0: 'always' }, 1200))).toContain('display:block');
    });
});

describe('masonry alignment', () => {
    // The four options are text-align values ('justify' is not even a justify-items one) and align
    // the content of a column. Written as justify-items they shrank every column to its content
    // width, so a masonry of empty views collapsed to a set of lines.
    it('aligns the column content and leaves the columns stretched', () => {
        expect(markup(widget(MaterialDesignMasonryViews, { countViews: 1, View0: 'a', viewAlignment: 'left' }, 1200))).toContain('text-align:left');
        expect(markup(widget(MaterialDesignMasonryViews, { countViews: 1, View0: 'a', viewAlignment: 'justify' }, 1200))).toContain('text-align:justify');
        expect(markup(widget(MaterialDesignMasonryViews, { countViews: 1, View0: 'a' }, 1200))).toContain('text-align:center');
        expect(markup(widget(MaterialDesignMasonryViews, { countViews: 1, View0: 'a' }, 1200))).not.toContain('justify-items');
    });

    it('leaves the grid widget alone, which has its own two alignment fields', () => {
        const grid = markup(widget(MaterialDesignGridViews, { countViews: 1, View0: 'a', viewAlignment: 'left' }, 1200));
        expect(grid).not.toContain('justify-items');
        expect(grid).not.toContain('text-align');
    });
});

describe('grid span per breakpoint', () => {
    const one = { countViews: 1, View0: 'a' };
    const width = (html: string): string | undefined => /<div style="display:block;width:([^;"]+)/.exec(html)?.[1];

    it('falls back to the legacy spans: phone 12 and 6, tablet 4 and 3, desktop 3', () => {
        expect(width(markup(widget(MaterialDesignGridViews, one, 300)))).toBe('100%');
        expect(width(markup(widget(MaterialDesignGridViews, one, 600)))).toBe('50%');
        expect(width(markup(widget(MaterialDesignGridViews, one, 760)))).toBe('33.33333333333333%');
        expect(width(markup(widget(MaterialDesignGridViews, one, 900)))).toBe('25%');
        expect(width(markup(widget(MaterialDesignGridViews, one, 1200)))).toBe('25%');
    });

    it('takes the common span of the breakpoint, then the span of the view', () => {
        expect(width(markup(widget(MaterialDesignGridViews, { ...one, handyGridPortraitColSpan: 6 }, 300)))).toBe('50%');
        expect(width(markup(widget(MaterialDesignGridViews, { ...one, handyGridPortraitColSpan: 6, handyGridPortraitColSpan0: 4 }, 300)))).toBe('33.33333333333333%');
    });

    it('ignores an unreadable span and clamps the rest to 1 … 12', () => {
        expect(width(markup(widget(MaterialDesignGridViews, { ...one, handyGridPortraitColSpan: 'wide' }, 300)))).toBe('100%');
        expect(width(markup(widget(MaterialDesignGridViews, { ...one, handyGridPortraitColSpan: '' }, 300)))).toBe('100%');
        expect(width(markup(widget(MaterialDesignGridViews, { ...one, viewColSpan: 0 }, 1200)))).toBe('8.333333333333332%');
        expect(width(markup(widget(MaterialDesignGridViews, { ...one, viewColSpan: 20 }, 1200)))).toBe('100%');
    });
});

describe('grid rows', () => {
    const three = { countViews: 3, View0: 'a', View1: 'b', View2: 'c', viewColSpan: 6 };
    const widths = (html: string): string[] => [...html.matchAll(/<div style="display:block;width:([^;"]+)/g)].map(m => m[1]);

    // Spans past 12 start a new row, as in the original widget; without wrapping, three halves shrank into one row.
    it('wraps a row once its spans pass 12', () => {
        expect(markup(widget(MaterialDesignGridViews, three, 1200))).toContain('flex-wrap:wrap');
    });

    it('takes the gaps out of the spans, so two halves and a gap fill one row exactly', () => {
        expect(widths(markup(widget(MaterialDesignGridViews, { ...three, desktopGaps: 16 }, 1200)))).toEqual(Array(3).fill('calc((100% + 16px) * 0.5 - 16px)'));
        expect(widths(markup(widget(MaterialDesignGridViews, three, 1200)))).toEqual(['50%', '50%', '50%']);
    });

    it('treats a negative or unreadable gap as none', () => {
        expect(widths(markup(widget(MaterialDesignGridViews, { ...three, desktopGaps: -8 }, 1200)))[0]).toBe('50%');
        expect(widths(markup(widget(MaterialDesignGridViews, { ...three, desktopGaps: 'wide' }, 1200)))[0]).toBe('50%');
        expect(markup(widget(MaterialDesignGridViews, { ...three, desktopGaps: -8 }, 1200))).toContain('gap:0');
    });
});

describe('masonry columns', () => {
    const three = { countViews: 3, View0: 'a', View1: 'b', View2: 'c' };

    // Columns as in the original widget: a short tile lets the next one move up, where grid rows left a gap.
    it('flows the views through CSS columns, not grid rows', () => {
        const html = markup(widget(MaterialDesignMasonryViews, { ...three, countCols: 2, desktopGaps: 12 }, 1200));
        expect(html).toContain('column-count:2');
        expect(html).toContain('column-gap:12px');
        expect(html).not.toContain('grid-template-columns');
        expect(html).toContain('display:inline-block;vertical-align:top;break-inside:avoid;padding-bottom:12px;width:100%');
    });

    it('keeps the column count between 1 and 12 and a hidden view out of the flow', () => {
        expect(markup(widget(MaterialDesignMasonryViews, { ...three, countCols: 0 }, 1200))).toContain('column-count:1');
        expect(markup(widget(MaterialDesignMasonryViews, { ...three, countCols: 40 }, 1200))).toContain('column-count:12');
        expect(markup(widget(MaterialDesignMasonryViews, { ...three, countCols: 'many' }, 1200))).toContain('column-count:3');
        expect(markup(widget(MaterialDesignMasonryViews, { ...three, desktopGaps: -4 }, 1200))).toContain('column-gap:0');
        expect(markup(widget(MaterialDesignMasonryViews, { ...three, visibilityOid1: 'x.0.on', visibilityConditionValue1: '1' }, 1200, { 'x.0.on.val': 0 }))).toContain('display:none');
    });
});

describe('review follow-ups', () => {
    const three = { countViews: 3, View0: 'a', View1: 'b', View2: 'c' };

    // Wrapped rows took an equal share of the widget height each, with empty bands between them.
    it('keeps wrapped grid rows together at the vertical alignment', () => {
        expect(markup(widget(MaterialDesignGridViews, { ...three, viewColSpan: 6 }, 1200))).toContain('align-content:center');
        expect(markup(widget(MaterialDesignGridViews, { ...three, viewColSpan: 6, viewVertAlignment: 'flex-start' }, 1200))).toContain('align-content:flex-start');
    });

    // A width without a unit was dropped by the browser, and the inline-block view shrank to nothing.
    it('reads a masonry view width without a unit as pixels', () => {
        const width = (value: unknown): string | undefined => /break-inside:avoid;padding-bottom:0;width:([^;"]+)/.exec(markup(widget(MaterialDesignMasonryViews, { countViews: 1, View0: 'a', viewsWidth0: value }, 1200)))?.[1];
        expect(width('200')).toBe('200px');
        expect(width(150.5)).toBe('150.5px');
        expect(width('')).toBe('100%');
        expect(width('50%')).toBe('50%');
        expect(width('calc(100% - 20px)')).toBe('calc(100% - 20px)');
    });
});

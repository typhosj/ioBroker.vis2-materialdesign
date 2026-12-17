import type React from 'react';

export type PresetValues = Record<string, string | number | boolean | null>;

/** What a mounted widget offers the preset dialog: its own render with other data, and the element it sits in. */
export interface PreviewSource {
    renderPreview(values: PresetValues): React.JSX.Element;
    element(): HTMLElement | null;
}

// Keyed by widget id. The editor shows attributes only for a selected widget, and a selected widget
// is mounted on the canvas, so its source is here whenever the dialog can open.
export const previewSources = new Map<string, PreviewSource>();

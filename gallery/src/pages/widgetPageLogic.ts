export const pickVariant = <V extends { id: string }>(entry: { variants: V[] }, id?: string): V => entry.variants.find(v => v.id === id) ?? entry.variants[0];

export function parseDatapointInput(old: ioBroker.StateValue | undefined, raw: string): { ok: true; value: ioBroker.StateValue } | { ok: false } {
    if (typeof old === 'number') {
        const value = raw.trim() === '' ? NaN : Number(raw);
        return Number.isFinite(value) ? { ok: true, value } : { ok: false };
    }
    if (typeof old === 'boolean') return raw === 'true' || raw === 'false' ? { ok: true, value: raw === 'true' } : { ok: false };
    return { ok: true, value: raw };
}

export function parseStoredData(raw: string | null): Record<string, unknown> | undefined {
    try {
        const parsed: unknown = JSON.parse(raw ?? 'null');
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : undefined;
    } catch {
        return undefined;
    }
}

export type StageSize = { width: number | 'fill'; height: number };
export const SIZE_MIN = 16;
export const SIZE_MAX = 2000;

const inRange = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= SIZE_MIN && n <= SIZE_MAX;

export function parseSizeInput(raw: string): number | undefined {
    const text = raw.trim();
    if (!/^\d+$/.test(text)) return undefined;
    const value = Number(text);
    return inRange(value) ? value : undefined;
}

export function parseStoredSize(raw: string | null): StageSize | undefined {
    const parsed = parseStoredData(raw);
    if (!parsed || !inRange(parsed.height) || !(parsed.width === 'fill' || inRange(parsed.width))) return undefined;
    return { width: parsed.width, height: parsed.height };
}

const clampSize = (n: number): number => Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(n)));

export function sizeFromMessage(data: unknown): { width: number; height: number } | undefined {
    if (!data || typeof data !== 'object') return undefined;
    const { type, width, height } = data as Record<string, unknown>;
    if (type !== 'gallery-size' || typeof width !== 'number' || typeof height !== 'number' || !Number.isFinite(width) || !Number.isFinite(height)) return undefined;
    return { width: clampSize(width), height: clampSize(height) };
}

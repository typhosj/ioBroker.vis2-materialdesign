import { describe, expect, it } from 'vitest';

import { SIZE_MAX, SIZE_MIN, parseDatapointInput, parseSizeInput, parseStoredData, parseStoredSize, pickVariant, sizeFromMessage } from './widgetPageLogic';

const variant = (id: string): { id: string; label: string; data: Record<string, unknown>; size: { width: number; height: number } } => ({ id, label: id, data: {}, size: { width: 1, height: 1 } });
const entry = { variants: [variant('default'), variant('b')] };

describe('pickVariant', () => {
    it('returns the variant with the id', () => expect(pickVariant(entry, 'b').id).toBe('b'));
    it.each([['unknown', 'nope'], ['undefined', undefined], ['empty', '']])('falls back to the first variant for %s', (_n, id) => expect(pickVariant(entry, id).id).toBe('default'));
});

describe('parseDatapointInput', () => {
    it.each([['42', 42], ['-0.5', -0.5], ['1e3', 1000]])('accepts number %s', (raw, value) => expect(parseDatapointInput(5, raw)).toEqual({ ok: true, value }));
    it.each(['', '  ', 'abc', 'NaN', 'Infinity'])('rejects number input %j', raw => expect(parseDatapointInput(5, raw)).toEqual({ ok: false }));
    it.each([['true', true], ['false', false]])('accepts boolean %s', (raw, value) => expect(parseDatapointInput(true, raw)).toEqual({ ok: true, value }));
    it.each(['TRUE', '1', ''])('rejects boolean input %j', raw => expect(parseDatapointInput(false, raw)).toEqual({ ok: false }));
    it.each(['', 'x'])('keeps string input %j as typed', raw => expect(parseDatapointInput('a', raw)).toEqual({ ok: true, value: raw }));
    it('treats an unset state as a string', () => expect(parseDatapointInput(undefined, 'x')).toEqual({ ok: true, value: 'x' }));
});

describe('parseStoredData', () => {
    it.each([null, '', 'not json', '5', '"x"', '[]', 'null'])('ignores %j', raw => expect(parseStoredData(raw)).toBeUndefined());
    it('returns a plain object', () => expect(parseStoredData('{"a":1}')).toEqual({ a: 1 }));
});

describe('parseSizeInput', () => {
    it.each([['16', 16], ['2000', 2000], [' 320 ', 320]])('accepts %j', (raw, value) => expect(parseSizeInput(raw)).toBe(value));
    it.each(['', '  ', 'abc', '15', '2001', '0', '-20', '12.5', '1e3', 'Infinity', 'NaN', '320px'])('rejects %j', raw => expect(parseSizeInput(raw)).toBeUndefined());
    it('keeps the bounds the fields announce', () => expect([SIZE_MIN, SIZE_MAX]).toEqual([16, 2000]));
});

describe('parseStoredSize', () => {
    it('returns a fixed size', () => expect(parseStoredSize('{"width":320,"height":180}')).toEqual({ width: 320, height: 180 }));
    it('keeps a fill width', () => expect(parseStoredSize('{"width":"fill","height":400}')).toEqual({ width: 'fill', height: 400 }));
    it.each([null, '', 'not json', '[]', 'null', '{"width":320}', '{"width":"auto","height":100}', '{"width":15,"height":100}', '{"width":320,"height":2001}', '{"width":320.5,"height":100}', '{"width":"320","height":100}'])('ignores %j', raw => expect(parseStoredSize(raw)).toBeUndefined());
});

describe('sizeFromMessage', () => {
    it('rounds a dragged size', () => expect(sizeFromMessage({ type: 'gallery-size', width: 320.4, height: 179.6 })).toEqual({ width: 320, height: 180 }));
    it('clamps to the bounds', () => expect(sizeFromMessage({ type: 'gallery-size', width: 3, height: 99999 })).toEqual({ width: SIZE_MIN, height: SIZE_MAX }));
    it.each([null, 'gallery-size', 5, [], {}, { type: 'gallery-data', width: 1, height: 1 }, { type: 'gallery-size', width: '320', height: 100 }, { type: 'gallery-size', width: NaN, height: 100 }, { type: 'gallery-size', width: 100, height: Infinity }])('ignores %j', data => expect(sizeFromMessage(data)).toBeUndefined());
});

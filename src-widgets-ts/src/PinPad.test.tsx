import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import PinPad from './PinPad';
import { keyLook } from './keyLook';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ''; });

const show = (pin: Parameters<typeof PinPad>[0]['pin']) => {
    const onUnlock = vi.fn();
    const onCancel = vi.fn();
    act(() => root.render(<PinPad dark={false} m3 onCancel={onCancel} onUnlock={onUnlock} pin={pin} />));
    const key = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('[data-pin-key]')].find(button => button.dataset.pinKey === label)!;
    const down = (label: string) => act(() => { key(label).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); });
    const press = (label: string) => { down(label); act(() => { key(label).click(); }); };
    const ghostClick = (label: string) => act(() => { key(label).click(); });
    const dots = () => document.querySelectorAll('[data-pin-dot][data-filled="true"]').length;
    return { onUnlock, onCancel, key, press, down, ghostClick, dots };
};

describe('PinPad', () => {
    it('keeps its clicks and keys from bubbling through the React tree to the widget that opened it', () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        act(() => root.render(<div onClick={onClick} onKeyDown={onKeyDown}><PinPad dark={false} m3 onCancel={vi.fn()} onUnlock={vi.fn()} pin={{ kind: 'pin', pin: '12' }} /></div>));
        const key = document.querySelector<HTMLButtonElement>('[data-pin-key="5"]')!;
        act(() => { key.click(); });
        act(() => { key.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' })); });
        act(() => { key.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: '1' })); });
        expect(onClick).not.toHaveBeenCalled();
        expect(onKeyDown).not.toHaveBeenCalled();
    });

    it.each([[false], [true]])('keeps the focus in the dialog on Tab (shift %s), and the digits still count', shiftKey => {
        const pad = show({ kind: 'pin', pin: '12' });
        const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
        expect(document.activeElement).toBe(dialog);
        const tab = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Tab', shiftKey });
        act(() => { dialog.dispatchEvent(tab); });
        expect(tab.defaultPrevented).toBe(true);
        act(() => { dialog.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '1' })); });
        expect(pad.dots()).toBe(1);
    });

    it.each([['the scrim', '.mdw-pin-scrim'], ['a key', '[data-pin-key="5"]']])('a mouse press on %s does not take the focus from the dialog', (_name, selector) => {
        show({ kind: 'pin', pin: '12' });
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        act(() => { document.querySelector(selector)!.dispatchEvent(down); });
        expect(down.defaultPrevented).toBe(true);
    });

    it('leaves other keys alone', () => {
        show({ kind: 'pin', pin: '12' });
        const other = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'a' });
        act(() => { document.querySelector('[role="dialog"]')!.dispatchEvent(other); });
        expect(other.defaultPrevented).toBe(false);
    });

    it('shows a 4x3 grid and no input element', () => {
        show({ kind: 'pin', pin: '12' });
        const labels = [...document.querySelectorAll<HTMLButtonElement>('[data-pin-key]')].map(button => button.dataset.pinKey);
        expect(labels).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', 'cancel', '0', 'delete']);
        expect(document.querySelector('input, textarea')).toBeNull();
    });

    it('checks once as many digits as the PIN has are typed', () => {
        const pad = show({ kind: 'pin', pin: '4711' });
        pad.press('4'); pad.press('7'); pad.press('1');
        expect(pad.onUnlock).not.toHaveBeenCalled();
        expect(pad.dots()).toBe(3);
        pad.press('1');
        expect(pad.onUnlock).toHaveBeenCalledWith('4711');
    });

    it('a wrong PIN clears the digits and stays open', () => {
        const pad = show({ kind: 'pin', pin: '12' });
        pad.press('1'); pad.press('3');
        expect(pad.onUnlock).not.toHaveBeenCalled();
        expect(pad.dots()).toBe(0);
        expect(document.querySelector('[data-pin-wrong="true"]')).not.toBeNull();
        pad.press('1'); pad.press('2');
        expect(pad.onUnlock).toHaveBeenCalledWith('12');
    });

    it('shakes again on every wrong try, also with a one-digit PIN', () => {
        const pad = show({ kind: 'pin', pin: '7' });
        const shake = () => document.querySelector<HTMLElement>('[role="dialog"]')!.style.animation;
        expect(shake()).toBe('');
        const seen: string[] = [];
        for (const digit of ['1', '2', '3']) { pad.press(digit); seen.push(shake()); }
        expect(seen.every(animation => animation.startsWith('mdw-pin-shake-'))).toBe(true);
        expect(seen[0]).not.toBe(seen[1]);
        expect(seen[1]).not.toBe(seen[2]);
        expect(pad.onUnlock).not.toHaveBeenCalled();
        pad.press('7');
        expect(pad.onUnlock).toHaveBeenCalledWith('7');
    });

    it('a digit after a wrong try stops the shake of a longer PIN', () => {
        const pad = show({ kind: 'pin', pin: '12' });
        pad.press('9'); pad.press('9');
        expect(document.querySelector('[data-pin-wrong="true"]')).not.toBeNull();
        pad.press('1');
        expect(document.querySelector('[data-pin-wrong="true"]')).toBeNull();
    });

    it('delete removes the last digit, cancel cancels', () => {
        const pad = show({ kind: 'pin', pin: '123' });
        pad.press('1'); pad.press('9'); pad.press('delete');
        expect(pad.dots()).toBe(1);
        pad.press('2'); pad.press('3');
        expect(pad.onUnlock).toHaveBeenCalledWith('123');
        pad.press('cancel');
        expect(pad.onCancel).toHaveBeenCalledTimes(1);
    });

    it('ignores a click that has no pointerdown on the same key (ghost click of the opening tap)', () => {
        const pad = show({ kind: 'pin', pin: '12' });
        pad.ghostClick('1');
        expect(pad.dots()).toBe(0);
        pad.down('1');
        pad.ghostClick('2');
        expect(pad.dots()).toBe(0);
        pad.press('1');
        expect(pad.dots()).toBe(1);
        pad.ghostClick('1');
        expect(pad.dots()).toBe(1);
        pad.ghostClick('cancel');
        expect(pad.onCancel).not.toHaveBeenCalled();
    });

    it('takes digits, Backspace and Escape from a hardware keyboard', () => {
        const pad = show({ kind: 'pin', pin: '123' });
        const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
        const key = (k: string) => act(() => { dialog.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
        key('1'); key('9'); key('Backspace'); key('2'); key('3');
        expect(pad.onUnlock).toHaveBeenCalledWith('123');
        key('Escape');
        expect(pad.onCancel).toHaveBeenCalledTimes(1);
    });

    it('a PIN that is not set up disables the digits; only cancel works', () => {
        const pad = show({ kind: 'invalid' });
        expect(document.body.textContent).toContain('pinPadNotSetUp');
        expect(pad.key('1').disabled).toBe(true);
        expect(pad.key('delete').disabled).toBe(true);
        expect(pad.key('cancel').disabled).toBe(false);
        pad.press('cancel');
        expect(pad.onCancel).toHaveBeenCalledTimes(1);
    });
});

describe('keyLook', () => {
    it('gives the keyboard defaults in both styles and clamps sizes', () => {
        expect(keyLook({}, true, false)).toMatchObject({ key: 'var(--md-sys-color-surface)', text: 'var(--md-sys-color-on-surface)', fontSize: 18, gap: 6, radius: 8 });
        expect(keyLook({}, false, true).background).toBe('#121212');
        expect(keyLook({ keyboardFontSize: 500, keyboardKeyGap: -3 }, false, false)).toMatchObject({ fontSize: 64, gap: 0 });
    });

    it('paints Enter in the accent color, with text that stays readable on it in light and dark', () => {
        expect(keyLook({}, true, false)).toMatchObject({ enter: 'var(--md-sys-color-primary)', enterText: 'var(--md-sys-color-on-primary)' });
        expect(keyLook({}, false, false)).toMatchObject({ enter: '#44739e', enterText: '#fff' });
        expect(keyLook({}, false, true)).toMatchObject({ enter: '#8ab4e8', enterText: '#000' });
        expect(keyLook({ keyboardEnterKeyColor: '#123456', keyboardEnterKeyTextColor: '#abcdef' }, false, false)).toMatchObject({ enter: '#123456', enterText: '#abcdef' });
    });

    it('draws Enter inverted in the own palette when keyboard colors are set but Enter has none', () => {
        const own = { keyboardBackground: '#182634', keyboardKeyColor: '#344e61', keyboardKeyTextColor: '#eef6fb', keyboardSpecialKeyColor: '#47667b' };
        for (const isM3 of [true, false]) {
            for (const isDark of [true, false]) expect(keyLook(own, isM3, isDark)).toMatchObject({ enter: '#eef6fb', enterText: '#182634' });
        }
        expect(keyLook({ ...own, keyboardEnterKeyColor: '#55b8d8' }, true, true)).toMatchObject({ enter: '#55b8d8', enterText: 'var(--md-sys-color-on-primary)' });
        expect(keyLook({ ...own, keyboardEnterKeyColor: '#55b8d8', keyboardEnterKeyTextColor: '#003643' }, true, true)).toMatchObject({ enter: '#55b8d8', enterText: '#003643' });
        expect(keyLook({ ...own, keyboardEnterKeyTextColor: '#003643' }, true, true)).toMatchObject({ enter: '#eef6fb', enterText: '#003643' });
        // One own color is enough; the unset side keeps its default.
        expect(keyLook({ keyboardSpecialKeyColor: '#47667b' }, true, false)).toMatchObject({ enter: 'var(--md-sys-color-on-surface)', enterText: 'var(--md-sys-color-surface-container-high)' });
        expect(keyLook({ keyboardKeyColor: '' }, true, false).enter).toBe('var(--md-sys-color-primary)');
        expect(keyLook({ keyboardKeyColor: '#mdwTheme:vis-materialdesign.0.colors.x' }, true, false).enter).toBe('var(--md-sys-color-primary)');
    });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import meta from 'virtual:gallery-meta';

import { ADAPTER_OBJECT_ID } from './fakeSocket';
import { TEST_VERSION, createRuntime } from './runtime';

const values = (runtime: ReturnType<typeof createRuntime>) => runtime.store.ids().map(id => [id, runtime.store.getState(id)?.val]);

describe('createRuntime', () => {
    afterEach(() => vi.useRealTimers());

    it('uses the fixed test time for the dynamic states in test mode, whatever the clock says', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-03-02T08:00:00+01:00'));
        const a = createRuntime({ test: true });
        vi.setSystemTime(new Date('2027-09-20T23:30:00+02:00'));
        const b = createRuntime({ test: true });
        expect(values(a)).toEqual(values(b));
    });

    it('still follows the clock outside test mode and honours an explicit time', () => {
        const early = createRuntime({ test: false, now: new Date('2026-03-02T08:00:00+01:00') });
        const late = createRuntime({ test: false, now: new Date('2027-09-20T23:30:00+02:00') });
        early.stop();
        late.stop();
        expect(values(early)).not.toEqual(values(late));
    });

    it('reports the fixed test version in test mode and the package version outside it', async () => {
        const test = createRuntime({ test: true });
        const live = createRuntime({ test: false });
        live.stop();
        const version = async (runtime: ReturnType<typeof createRuntime>) => (await runtime.socket.getObject(ADAPTER_OBJECT_ID))?.common.version;
        expect(meta.version).not.toBe('');
        expect(await version(test)).toBe(TEST_VERSION);
        expect(await version(live)).toBe(meta.version);
    });
});

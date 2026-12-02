// Turns the clip of the media test (gallery/test-results/media) into gallery/dist/media/preview.webp.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raw = fileURLToPath(new URL('../test-results/media/', import.meta.url));
const out = fileURLToPath(new URL('../dist/media/', import.meta.url));
const PREVIEW_MAX = 1.5 * 1024 * 1024;

const ffmpeg = (...args) => {
    const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
    if (result.error || result.status !== 0) {
        throw new Error(`ffmpeg ${args.join(' ')} failed${result.error ? `: ${result.error.message}` : ''}`);
    }
};

mkdirSync(out, { recursive: true });
const { start, duration } = JSON.parse(readFileSync(`${raw}preview.json`, 'utf8'));
let size = Infinity;
for (const fps of [10, 6]) {
    ffmpeg(
        '-ss',
        String(start),
        '-t',
        String(duration),
        '-i',
        `${raw}preview.webm`,
        '-vf',
        `fps=${fps},scale=960:-1`,
        '-loop',
        '0',
        '-quality',
        '70',
        `${out}preview.webp`,
    );
    size = statSync(`${out}preview.webp`).size;
    console.log(`preview.webp ${(size / 1024).toFixed(0)} kB at ${fps} fps`);
    if (size <= PREVIEW_MAX) {
        break;
    }
}
if (size > PREVIEW_MAX) {
    throw new Error('preview.webp stays above 1.5 MB even at 6 fps');
}

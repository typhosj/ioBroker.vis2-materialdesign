// Runs the screenshot comparison in the Playwright Linux image, so local reference images and CI
// match pixel for pixel. Build gallery/dist on the host first: only plain JavaScript from the mounted
// repo (@playwright/test, serve.mjs) runs in the container, never Vite with its native binaries.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const version = JSON.parse(
    readFileSync(new URL('../../node_modules/@playwright/test/package.json', import.meta.url), 'utf8'),
).version;
const repo = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
const ok = (cmd, args) => spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;

// Docker Engine inside WSL is not on the Windows PATH; reach it through wsl.exe with a /mnt path.
let docker;
let mount = repo;
if (ok('docker', ['version'])) {
    docker = ['docker'];
} else if (process.platform === 'win32' && ok('wsl.exe', ['-e', 'docker', 'version'])) {
    docker = ['wsl.exe', '-e', 'docker'];
    mount = repo.replace(/^([A-Za-z]):/, (_, drive) => `/mnt/${drive.toLowerCase()}`).replace(/\\/g, '/');
}
if (!docker) {
    console.warn('Docker not available: skipping the screenshot comparison (it only runs in the Linux container).');
    process.exit(0);
}

const args = [
    'run',
    '--rm',
    '--ipc=host',
    // As root, the container leaves test-results and playwright-report owned by root on a Linux host,
    // and the next Playwright run on the host (gallery:media in CI) cannot clear them.
    ...(process.getuid ? ['--user', `${process.getuid()}:${process.getgid()}`, '-e', 'HOME=/tmp'] : []),
    '-e',
    'CI',
    '-v',
    `${mount}:/work`,
    '-w',
    '/work',
    `mcr.microsoft.com/playwright:v${version}-noble`,
    'node',
    'node_modules/@playwright/test/cli.js',
    'test',
    '-c',
    'gallery/playwright.config.ts',
    '--project=visual',
    ...process.argv.slice(2),
];
const result = spawnSync(docker[0], [...docker.slice(1), ...args], { stdio: 'inherit' });
process.exit(result.status ?? 1);

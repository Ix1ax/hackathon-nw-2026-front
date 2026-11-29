import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

if (!process.argv[2]) throw new Error('Pass the path to a checkout of nwstep-2026-backend');
const backend = resolve(process.argv[2]);
const here = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(here, '../public/engine');
const command = resolve(backend, 'cmd/browser');
const go = (args, env = process.env) =>
  execFileSync('go', args, { cwd: backend, env, stdio: ['ignore', 'pipe', 'inherit'] })
    .toString().trim();
mkdirSync(command, { recursive: true });
mkdirSync(output, { recursive: true });
const catalogCommand = resolve(backend, 'cmd/browser-worlds');
mkdirSync(catalogCommand, { recursive: true });
copyFileSync(resolve(here, 'worlds.go'), resolve(catalogCommand, 'main.go'));
writeFileSync(resolve(output, 'worlds.json'), go(['run', './cmd/browser-worlds']));
copyFileSync(resolve(here, 'main.go'), resolve(command, 'main.go'));
cpSync(resolve(here, 'tcplisten'), resolve(command, 'tcplisten'), { recursive: true });

// Use a separate module file so the backend checkout retains its native build.
copyFileSync(resolve(backend, 'go.mod'), resolve(backend, 'browser.mod'));
copyFileSync(resolve(backend, 'go.sum'), resolve(backend, 'browser.sum'));
go(['mod', 'edit', '-modfile=browser.mod', '-replace=github.com/valyala/tcplisten=./cmd/browser/tcplisten']);
go(['build', '-modfile=browser.mod', '-trimpath', '-o', resolve(output, 'lab.wasm'), './cmd/browser'],
  { ...process.env, GOOS: 'js', GOARCH: 'wasm' });
copyFileSync(resolve(go(['env', 'GOROOT']), 'lib/wasm/wasm_exec.js'), resolve(output, 'wasm_exec.js'));
const wasm = resolve(output, 'lab.wasm');
writeFileSync(resolve(output, 'lab.wasm.gz'), gzipSync(readFileSync(wasm), { level: 9 }));
rmSync(wasm);

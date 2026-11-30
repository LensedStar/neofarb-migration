// Настоящая `astro build` в копии проекта с подменёнными файлами.
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '..');
// Внутри проекта, чтобы пакеты находились в его node_modules.
const parent = join(root, '.content-test');
const astroDir = join(root, 'node_modules/astro');
const astroBin = join(astroDir, JSON.parse(readFileSync(join(astroDir, 'package.json'), 'utf8')).bin.astro);

export function createSandbox(name) {
  const base = join(parent, name);
  let counter = 0;

  return {
    clean() {
      rmSync(base, { recursive: true, force: true, maxRetries: 5 });
      try {
        rmdirSync(parent);
      } catch {
        // Папки нет или в ней работает другой тестовый файл.
      }
    },

    /** Содержимое null удаляет файл. */
    async build(files, env = {}) {
      const dir = join(base, String(counter++));
      mkdirSync(dir, { recursive: true });
      for (const item of ['src', 'public', 'astro.config.mjs', 'tsconfig.json', 'package.json']) {
        // Настоящие PDF весят десятки мегабайт, для тестов хватает пустышек с теми же именами.
        cpSync(join(root, item), join(dir, item), { recursive: true, filter: (path) => !path.endsWith('.pdf') });
      }
      for (const name of readdirSync(join(root, 'public/documents')).filter((file) => file.endsWith('.pdf'))) {
        writeFileSync(join(dir, 'public/documents', name), '%PDF');
      }
      for (const [path, content] of Object.entries(files)) {
        const target = join(dir, path);
        if (content === null) {
          rmSync(target);
        } else {
          mkdirSync(join(target, '..'), { recursive: true });
          writeFileSync(target, content);
        }
      }
      const result = await new Promise((done, fail) => {
        const child = spawn(process.execPath, [astroBin, 'build'], {
          cwd: dir,
          env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ASTRO_TELEMETRY_DISABLED: '1', ...env },
        });
        let output = '';
        child.stdout.on('data', (chunk) => (output += chunk));
        child.stderr.on('data', (chunk) => (output += chunk));
        child.on('error', fail);
        child.on('close', (code) => done({ code, output }));
      });
      return { ...result, dist: join(dir, 'dist') };
    },
  };
}

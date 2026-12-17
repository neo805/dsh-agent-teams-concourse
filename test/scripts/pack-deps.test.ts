import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  declaredDependencyNames,
  linkDeclaredDependencies,
} from '../../scripts/pack-deps.mjs';

describe('pack-smoke 依赖隔离', () => {
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length > 0) rmSync(dirs.pop()!, { recursive: true, force: true });
  });

  it('只为 dependencies + peerDependencies 建链接，不暴露 dev/未声明包', () => {
    const root = mkdtempSync(join(tmpdir(), 'concourse-pack-deps-'));
    dirs.push(root);
    for (const name of ['declared', 'peer', 'undeclared']) {
      mkdirSync(join(root, 'node_modules', name), { recursive: true });
    }
    const pkg = {
      dependencies: { declared: '1.0.0' },
      peerDependencies: { peer: '1.0.0' },
      devDependencies: { undeclared: '1.0.0' },
    };
    expect(declaredDependencyNames(pkg)).toEqual(['declared', 'peer']);

    const dest = join(root, 'package', 'node_modules');
    expect(linkDeclaredDependencies(root, dest, pkg)).toEqual(['declared', 'peer']);
    expect(readdirSync(dest).sort()).toEqual(['declared', 'peer']);
  });

  it('声明依赖在工作区缺失时 fail-loud', () => {
    const root = mkdtempSync(join(tmpdir(), 'concourse-pack-deps-'));
    dirs.push(root);
    expect(() =>
      linkDeclaredDependencies(root, join(root, 'package', 'node_modules'), {
        dependencies: { missing: '1.0.0' },
      }),
    ).toThrow(/missing/);
  });

  it('嵌套符号链接 + 传递依赖：链接源解析为 realpath，传递依赖可加载（known-bad 夹具）', async () => {
    const base = mkdtempSync(join(tmpdir(), 'concourse-pack-deps-'));
    dirs.push(base);
    // 模拟 pnpm store：declared 的传递依赖 transitive 与它在真实路径的 node_modules 同级。
    const storeModules = join(base, 'store', 'node_modules');
    const realDeclared = join(storeModules, 'declared');
    mkdirSync(realDeclared, { recursive: true });
    mkdirSync(join(storeModules, 'transitive'), { recursive: true });
    writeFileSync(
      join(realDeclared, 'package.json'),
      JSON.stringify({ name: 'declared', version: '1.0.0', type: 'module', main: 'index.js' }),
    );
    writeFileSync(
      join(realDeclared, 'index.js'),
      "import { transitive } from 'transitive';\nexport const value = transitive;\n",
    );
    writeFileSync(
      join(storeModules, 'transitive', 'package.json'),
      JSON.stringify({ name: 'transitive', version: '1.0.0', type: 'module', main: 'index.js' }),
    );
    writeFileSync(
      join(storeModules, 'transitive', 'index.js'),
      "export const transitive = 'transitive-ok';\n",
    );

    // 两级嵌套符号链接：root/node_modules/declared -> links/declared -> store/.../declared。
    const firstLink = join(base, 'links', 'declared');
    mkdirSync(join(base, 'links'), { recursive: true });
    symlinkSync(realDeclared, firstLink, 'junction');
    const root = join(base, 'root');
    mkdirSync(join(root, 'node_modules'), { recursive: true });
    symlinkSync(firstLink, join(root, 'node_modules', 'declared'), 'junction');

    const packageDir = join(base, 'package');
    const dest = join(packageDir, 'node_modules');
    expect(
      linkDeclaredDependencies(root, dest, { dependencies: { declared: '1.0.0' } }),
    ).toEqual(['declared']);

    // known-bad：若链接直接指向工作区符号链接路径，解析会依赖该嵌套链接继续存在。
    const rawTarget = readlinkSync(join(dest, 'declared'));
    const normalized = rawTarget.startsWith('\\\\?\\') ? rawTarget.slice(4) : rawTarget;
    expect(resolve(normalized)).toBe(realpathSync(join(root, 'node_modules', 'declared')));

    writeFileSync(
      join(packageDir, 'entry.mjs'),
      "import { value } from 'declared';\nexport default value;\n",
    );
    const mod = (await import(pathToFileURL(join(packageDir, 'entry.mjs')).href)) as {
      default?: string;
    };
    expect(mod.default).toBe('transitive-ok');
  });
});

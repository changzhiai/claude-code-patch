#!/usr/bin/env bun
import { $ } from 'bun'
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs'
import { dirname, join, resolve, basename } from 'path'

const ROOT = resolve(import.meta.dir, '..')
const SRC = join(ROOT, 'src')

const verbose = false;

if (verbose) console.log('--- Deep Sweep Stubber 2.6 ---')

// 1. Find all source files
const files = (await $`find src -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx"`.text())
  .split('\n')
  .filter(f => f.trim() !== '')

const localStubExports = new Map<string, Set<string>>()
const pkgStubExports = new Map<string, Set<string>>()

function resolveImport(importPath: string, fileDir: string) {
  let absBase;
  if (importPath.startsWith('src/')) {
    absBase = join(ROOT, importPath);
  } else if (importPath.startsWith('/')) {
    absBase = join(ROOT, importPath);
  } else if (importPath.startsWith('.')) {
    absBase = resolve(fileDir, importPath);
  } else {
    const pkgName = importPath.startsWith('@') ? importPath.split('/').slice(0, 2).join('/') : importPath.split('/')[0];
    const pkgPath = join(ROOT, 'node_modules', pkgName);
    if (existsSync(pkgPath)) {
      const idxFile = join(pkgPath, 'index.js');
      if (existsSync(idxFile) && readFileSync(idxFile, 'utf8').includes('Proxy')) {
        return { type: 'pkg', path: pkgName, isMissing: true };
      }
      return null;
    }
    if (importPath.startsWith('@ant/') || importPath.startsWith('@anthropic-ai/') || importPath === 'color-diff-napi') {
      return { type: 'pkg', path: pkgName, isMissing: true };
    }
    return null;
  }

  const cleanBase = absBase.replace(/\.(js|ts|tsx|jsx)$/, '');
  const possibleExts = ['.ts', '.tsx', '.d.ts', '.js', '.jsx', '.md', '.json']
  for (const ext of possibleExts) {
    const fullPath = cleanBase + ext;
    if (existsSync(fullPath)) {
      const content = readFileSync(fullPath, 'utf8');
      if (content.startsWith('// STUB:')) return { type: 'local', path: fullPath, isMissing: true };
      return { type: 'local', path: fullPath, isMissing: false };
    }
  }
  return { type: 'local', path: cleanBase + '.ts', isMissing: true };
}

for (const file of files) {
  const content = readFileSync(file, 'utf8')
  const fileDir = dirname(file)

  const namedMatches = content.matchAll(/import\s+(?:type\s+)?{([\s\S]*?)}\s+from\s+['"]([^'"]+)['"]/g)
  for (const nMatch of namedMatches) {
    const names = nMatch[1]
      .replace(/\/\/.*/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(',')
      .map(s => s.trim())
      .filter(s => s)
      .map(s => {
        const parts = s.split(/\s+/);
        if (parts[0] === 'type') return parts[1];
        return parts[0].split(/\s+as\s+/)[0].trim();
      })
      .filter(s => s);

    const resolved = resolveImport(nMatch[2], fileDir)
    if (resolved && resolved.isMissing) {
      const map = resolved.type === 'local' ? localStubExports : pkgStubExports;
      if (!map.has(resolved.path)) map.set(resolved.path, new Set())
      names.forEach(n => map.get(resolved.path)!.add(n))
    }
  }

  const simpleMatches = content.matchAll(/(?:import|from|require)\s*\(?\s*['"]([^'"]+)['"]/g)
  for (const sMatch of simpleMatches) {
    const resolved = resolveImport(sMatch[1], fileDir)
    if (resolved && resolved.isMissing) {
      const map = resolved.type === 'local' ? localStubExports : pkgStubExports;
      if (!map.has(resolved.path)) map.set(resolved.path, new Set())
    }
  }
}if (verbose) console.log(`Stubbing ${localStubExports.size} files and ${pkgStubExports.size} packages.`)


const STUB_IMPL = `(function createProxy(path) {
  const target = function() { return createProxy(path + "()"); };
  return new Proxy(target, {
    get: (t, prop) => {
      if (prop === Symbol.iterator) return [][Symbol.iterator];
      if (prop === Symbol.asyncIterator) return (async function* () { })();
      if (prop === "length") return 0;
      if (prop === "then") return undefined;
      if (typeof prop === "symbol") return undefined;
      if (typeof Array.prototype[prop] === "function") return Array.prototype[prop].bind(t);
      if (prop === "toJSON") return () => ({});
      if (prop === "toString") return () => "STUB:" + path;
      return createProxy(path + "." + String(prop));
    },
    apply: (t, thisArg, args) => createProxy(path + "()")
  });
})("")`;

for (const [absPath, names] of localStubExports.entries()) {
  const dir = dirname(absPath)
  mkdirSync(dir, { recursive: true })
  const base = basename(absPath)
  let content = `// STUB: ${base}\n`
  for (const name of names) {
    content += `export const ${name} = ${STUB_IMPL};\n`
  }
  content += `export default ${STUB_IMPL};\n`
  if (absPath.endsWith('.md')) content = `# ${base}\nStub content\n`;
  writeFileSync(absPath, content)
}

for (const [pkgName, names] of pkgStubExports.entries()) {
  const dir = join(ROOT, 'node_modules', pkgName)
  mkdirSync(dir, { recursive: true })
  let jsContent = `// STUB: ${pkgName}\n`;
  for (const name of names) {
    jsContent += `export const ${name} = ${STUB_IMPL};\n`;
  }
  jsContent += `export default ${STUB_IMPL};\n`;
  writeFileSync(join(dir, 'index.js'), jsContent)
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: pkgName, version: '0.0.0', type: 'module', main: 'index.js' }, null, 2))
}

// 4. Patch React for useEffectEvent if needed
const reactDevPath = join(ROOT, 'node_modules', 'react', 'cjs', 'react.development.js');
if (existsSync(reactDevPath)) {
  let content = readFileSync(reactDevPath, 'utf8');
  const target = "return resolveDispatcher().useEffectEvent(callback);";
  if (content.includes(target)) {
    const shim = `var dispatcher = resolveDispatcher();
      if (dispatcher && typeof dispatcher.useEffectEvent === 'function') {
        return dispatcher.useEffectEvent(callback);
      }
      var ref = exports.useRef(callback);
      exports.useLayoutEffect(function () {
        ref.current = callback;
      }, [callback]);
      return exports.useCallback(function () {
        return ref.current.apply(null, arguments);
      }, []);`;
    content = content.replace(target, shim);
    writeFileSync(reactDevPath, content);
    if (verbose) console.log('✅ Patched React useEffectEvent.');
  }
}

process.exit(0);

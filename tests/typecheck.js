/* Type-check the files that start with // @ts-check, using the TypeScript copy bundled with VS Code (nothing to install).
   Run: node tests/typecheck.js   (set TYPESCRIPT=/path/to/typescript to use another copy) */
import { createRequire } from 'node:module';
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const candidates = [process.env.TYPESCRIPT, '/Applications/Visual Studio Code.app/Contents/Resources/app/extensions/node_modules/typescript'].filter(Boolean);
const tsPath = candidates.find(path => existsSync(path));
if (!tsPath) {
  console.log('TypeScript not found. Install VS Code or set TYPESCRIPT=/path/to/typescript. Skipping.');
  process.exit(0);
}
const ts = require(tsPath);
const root = fileURLToPath(new URL('..', import.meta.url));
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith('.js')) files.push(path);
  }
})(join(root, 'js'));
const checked = files.filter(path => readFileSync(path, 'utf8').includes('// @ts-check'));
const program = ts.createProgram(files, {
  allowJs: true, checkJs: false, noEmit: true, strict: false, noImplicitAny: false,
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [],
});
const diagnostics = checked.flatMap(path => ts.getPreEmitDiagnostics(program, program.getSourceFile(path)));
for (const d of diagnostics) {
  const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
  console.log(`${relative(root, d.file.fileName)}:${line + 1}:${character + 1} ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
}
console.log(`Type-checked ${checked.length} of ${files.length} files: ${diagnostics.length} problem${diagnostics.length === 1 ? '' : 's'}.`);
process.exit(diagnostics.length ? 1 : 0);

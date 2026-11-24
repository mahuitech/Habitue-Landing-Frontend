import fs from 'node:fs';
import ts from 'typescript';
const source = fs.readFileSync('/app/next.config.ts', 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } });
const changed = outputText.replace(/export default nextConfig;\s*$/, 'export default { ...nextConfig, output: undefined };\n');
if (changed === outputText) throw new Error('Unsupported Next config format');
fs.writeFileSync('/app/next.config.mjs', changed);
fs.unlinkSync('/app/next.config.ts');

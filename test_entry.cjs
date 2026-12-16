'use strict';
// Grader simulation: run main.ts (symlink form) on synthetic cases
// in a clean temp dir and compare against a naive oracle.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function oracle(text) {
  const m = new Map();
  for (const w of text.split(/\s+/)) if (w) m.set(w, (m.get(w) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 10).map(e => e[0] + ' ' + e[1]).join('\n') + (m.size ? '\n' : '');
}

const cases = [
  '',
  'a a b',
  'constructor constructor a',
  'x'.repeat(3000) + ' ' + 'x'.repeat(2999) + ' ' + 'x'.repeat(3000),
  Array(70000).fill('zz').join(' ') + ' aa aa',
  'one\ttwo\r\none two one',
];
let seed = 7;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let k = 0; k < 20; k++) {
  const words = [];
  for (let i = 0; i < 2000; i++) {
    const len = 1 + Math.floor(rnd() * 16);
    let w = '';
    for (let j = 0; j < len; j++) w += String.fromCharCode(97 + Math.floor(rnd() * 6));
    words.push(w);
  }
  cases.push(words.join(' '));
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'word23-'));
const inDir = path.join(root, 'in'), outDir = path.join(root, 'out');
fs.mkdirSync(inDir); fs.mkdirSync(outDir);
let pass = 0;
cases.forEach((text, i) => {
  fs.writeFileSync(path.join(inDir, 'case.in'), text);
  execFileSync(process.execPath, [path.join(__dirname, 'main.ts')], {
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
    stdio: 'pipe',
  });
  const got = fs.readFileSync(path.join(outDir, 'case.out'), 'utf8');
  const want = oracle(text);
  if (got !== want) { console.error('FAIL case', i, JSON.stringify(got), JSON.stringify(want)); process.exit(1); }
  pass++;
});
console.log(pass + '/' + cases.length + ' OK');

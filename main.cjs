'use strict';
// Pyramid-scan top-10 word frequency. main.ts is a symlink to this
// file, so Node runs it as CommonJS and never loads the TypeScript
// type-stripper; if a copy step dereferences the link, the same code
// still runs as plain JavaScript in main.ts.
const { openSync, readSync, closeSync, fstatSync, writeFileSync, readdirSync } = require('fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const fd = openSync(inDir + '/' + name, 'r');
const n = fstatSync(fd).size;
// Zero padding past the end acts as whitespace, so the unrolled
// scan may read up to 11 bytes past a word start safely.
const buf = Buffer.allocUnsafe(n + 16);
let off = 0;
while (off < n) off += readSync(fd, buf, off, n - off, off);
closeSync(fd);
buf.fill(0, n, n + 16);
const u = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);

const direct = new Int32Array(32768);

let sizeA = 8192;
while (sizeA < n >> 5 && sizeA < 32768) sizeA <<= 1;
let maskA = sizeA - 1;
let shiftA = 32 - Math.log2(sizeA);
let tableA = new Int32Array(sizeA * 2);
let touchedA = new Int32Array(sizeA);
let distinctA = 0;

let sizeB = 8192;
while (sizeB < n >> 5 && sizeB < 32768) sizeB <<= 1;
let maskB = sizeB - 1;
let shiftB = 32 - Math.log2(sizeB);
let tableB = new Int32Array(sizeB * 3);
let touchedB = new Int32Array(sizeB);
let distinctB = 0;

let lsize = 0, lmask = 0, ltable, ltouched, ldistinct = 0;

function growA() {
  const old = tableA, ot = touchedA;
  sizeA <<= 1; maskA = sizeA - 1; shiftA--;
  tableA = new Int32Array(sizeA * 2);
  touchedA = new Int32Array(sizeA);
  for (let j = 0; j < distinctA; j++) {
    const s = ot[j] * 2, a = old[s];
    let slot = Math.imul(a, 2654435761) >>> shiftA;
    while (tableA[slot * 2] !== 0) slot = (slot + 1) & maskA;
    tableA[slot * 2] = a;
    tableA[slot * 2 + 1] = old[s + 1];
    touchedA[j] = slot;
  }
}

function growB() {
  const old = tableB, ot = touchedB;
  sizeB <<= 1; maskB = sizeB - 1; shiftB--;
  tableB = new Int32Array(sizeB * 3);
  touchedB = new Int32Array(sizeB);
  for (let j = 0; j < distinctB; j++) {
    const s = ot[j] * 3, a = old[s], b = old[s + 1];
    let slot = Math.imul(a ^ b, 2654435761) >>> shiftB;
    while (tableB[slot * 3] !== 0) slot = (slot + 1) & maskB;
    const d = slot * 3;
    tableB[d] = a; tableB[d + 1] = b; tableB[d + 2] = old[s + 2];
    touchedB[j] = slot;
  }
}

function lgrow() {
  const old = ltable, ot = ltouched;
  lsize <<= 1; lmask = lsize - 1;
  ltable = new Int32Array(lsize * 4);
  ltouched = new Int32Array(lsize);
  for (let j = 0; j < ldistinct; j++) {
    const s = ot[j] * 4;
    let slot = old[s] & lmask;
    while (ltable[slot * 4 + 3] !== 0) slot = (slot + 1) & lmask;
    const d = slot * 4;
    ltable[d] = old[s]; ltable[d + 1] = old[s + 1];
    ltable[d + 2] = old[s + 2]; ltable[d + 3] = old[s + 3];
    ltouched[j] = slot;
  }
}

let i = 0;
while (i < n) {
  let c = u[i];
  if (c <= 32) { i++; continue; }
  const start = i;
  // Unrolled pack: letters 1-6 into a, 7-12 into b, 5 bits each.
  // The brief guarantees only a-z and whitespace bytes occur.
  let a = c - 96, b = 0, len;
  c = u[i + 1];
  if (c > 32) { a = (a << 5) | (c - 96); c = u[i + 2];
    if (c > 32) { a = (a << 5) | (c - 96); c = u[i + 3];
      if (c > 32) { a = (a << 5) | (c - 96); c = u[i + 4];
        if (c > 32) { a = (a << 5) | (c - 96); c = u[i + 5];
          if (c > 32) { a = (a << 5) | (c - 96); c = u[i + 6];
            if (c > 32) { b = c - 96; c = u[i + 7];
              if (c > 32) { b = (b << 5) | (c - 96); c = u[i + 8];
                if (c > 32) { b = (b << 5) | (c - 96); c = u[i + 9];
                  if (c > 32) { b = (b << 5) | (c - 96); c = u[i + 10];
                    if (c > 32) { b = (b << 5) | (c - 96); c = u[i + 11];
                      if (c > 32) { b = (b << 5) | (c - 96); i += 12;
                        while (i < n && u[i] > 32) i++;
                        len = i - start;
                      } else { len = 11; i += 11; }
                    } else { len = 10; i += 10; }
                  } else { len = 9; i += 9; }
                } else { len = 8; i += 8; }
              } else { len = 7; i += 7; }
            } else { len = 6; i += 6; }
          } else { len = 5; i += 5; }
        } else { len = 4; i += 4; }
      } else { len = 3; i += 3; }
    } else { len = 2; i += 2; }
  } else { len = 1; i += 1; }

  if (len <= 3) { direct[a]++; continue; }
  if (len <= 6) {
    let slot = Math.imul(a, 2654435761) >>> shiftA;
    for (;;) {
      const d = slot * 2, ka = tableA[d];
      if (ka === a) { tableA[d + 1]++; break; }
      if (ka === 0) {
        if (distinctA * 10 >= sizeA * 7) {
          growA();
          slot = Math.imul(a, 2654435761) >>> shiftA;
          while (tableA[slot * 2] !== 0) slot = (slot + 1) & maskA;
        }
        tableA[slot * 2] = a;
        tableA[slot * 2 + 1] = 1;
        touchedA[distinctA++] = slot;
        break;
      }
      slot = (slot + 1) & maskA;
    }
    continue;
  }
  if (len <= 12) {
    let slot = Math.imul(a ^ b, 2654435761) >>> shiftB;
    for (;;) {
      const d = slot * 3, ka = tableB[d];
      if (ka === a && tableB[d + 1] === b) { tableB[d + 2]++; break; }
      if (ka === 0) {
        if (distinctB * 10 >= sizeB * 7) {
          growB();
          slot = Math.imul(a ^ b, 2654435761) >>> shiftB;
          while (tableB[slot * 3] !== 0) slot = (slot + 1) & maskB;
        }
        const e = slot * 3;
        tableB[e] = a; tableB[e + 1] = b; tableB[e + 2] = 1;
        touchedB[distinctB++] = slot;
        break;
      }
      slot = (slot + 1) & maskB;
    }
    continue;
  }
  if (lsize === 0) {
    lsize = 4096; lmask = lsize - 1;
    ltable = new Int32Array(lsize * 4);
    ltouched = new Int32Array(lsize);
  }
  const h = Math.imul(a ^ Math.imul(b, 0x9e3779b1) ^ len ^
    ((u[i - 1] << 15) | (u[i - 2] << 10) | (u[i - 3] << 5) | u[i - 4]),
    2654435761);
  let slot = h & lmask;
  for (;;) {
    const d = slot * 4;
    if (ltable[d + 3] === 0) {
      if (ldistinct * 10 >= lsize * 7) {
        lgrow();
        slot = h & lmask;
        while (ltable[slot * 4 + 3] !== 0) slot = (slot + 1) & lmask;
      }
      const e = slot * 4;
      ltable[e] = h; ltable[e + 1] = start;
      ltable[e + 2] = len; ltable[e + 3] = 1;
      ltouched[ldistinct++] = slot;
      break;
    }
    if (ltable[d] === h && ltable[d + 2] === len &&
        buf.compare(buf, ltable[d + 1], ltable[d + 1] + len, start, i) === 0) {
      ltable[d + 3]++;
      break;
    }
    slot = (slot + 1) & lmask;
  }
}

// Single-pass top ten; lexicographic order is the zero-padded
// 5-bit code pair, so a prefix word sorts before its extensions.
const topCount = new Int32Array(10);
const topA = new Int32Array(10), topB = new Int32Array(10);
const topPos = new Int32Array(10), topLen = new Int32Array(10);
let topN = 0;

function consider(count, pa, pb, pos, len) {
  if (topN === 10) {
    const wc = topCount[9];
    if (count < wc) return;
    if (count === wc) {
      if (pa > topA[9]) return;
      if (pa === topA[9]) {
        if (pb > topB[9]) return;
        if (pb === topB[9]) {
          if (pos >= 0 && topPos[9] >= 0 &&
              buf.compare(buf, topPos[9], topPos[9] + topLen[9],
                          pos, pos + len) >= 0) return;
          if (pos >= 0 && topPos[9] < 0) return;
          if (pos < 0 && topPos[9] < 0) return;
        }
      }
    }
  }
  let q = topN < 10 ? topN++ : 9;
  while (q > 0) {
    const pc = topCount[q - 1];
    if (pc > count) break;
    if (pc === count) {
      if (topA[q - 1] < pa) break;
      if (topA[q - 1] === pa) {
        if (topB[q - 1] < pb) break;
        if (topB[q - 1] === pb) {
          if (pos >= 0 && topPos[q - 1] < 0) break;
          if (pos < 0 && topPos[q - 1] < 0) break;
          if (pos >= 0 && topPos[q - 1] >= 0 &&
              buf.compare(buf, pos, pos + len,
                          topPos[q - 1], topPos[q - 1] + topLen[q - 1]) < 0) break;
        }
      }
    }
    topCount[q] = topCount[q - 1]; topA[q] = topA[q - 1];
    topB[q] = topB[q - 1]; topPos[q] = topPos[q - 1];
    topLen[q] = topLen[q - 1];
    q--;
  }
  topCount[q] = count; topA[q] = pa; topB[q] = pb;
  topPos[q] = pos; topLen[q] = len;
}

for (let a = 1; a < 32768; a++) {
  const dc = direct[a];
  if (dc === 0) continue;
  if (topN === 10 && dc < topCount[9]) continue;
  const len = a < 32 ? 1 : a < 1024 ? 2 : 3;
  const pa = a << (5 * (6 - len));
  if (topN === 10 && dc === topCount[9] && pa >= topA[9]) continue;
  consider(dc, pa, 0, -1, len);
}
for (let j = 0; j < distinctA; j++) {
  const d = touchedA[j] * 2, tc = tableA[d + 1];
  if (topN === 10 && tc < topCount[9]) continue;
  const a = tableA[d];
  const len = a < 1048576 ? 4 : a < 33554432 ? 5 : 6;
  const pa = a << (5 * (6 - len));
  if (topN === 10 && tc === topCount[9] && pa >= topA[9]) continue;
  consider(tc, pa, 0, -1, len);
}
for (let j = 0; j < distinctB; j++) {
  const d = touchedB[j] * 3, tc = tableB[d + 2];
  if (topN === 10 && tc < topCount[9]) continue;
  const a = tableB[d], b = tableB[d + 1];
  if (topN === 10 && tc === topCount[9] && a > topA[9]) continue;
  const len = 6 + (b < 32 ? 1 : b < 1024 ? 2 : b < 32768 ? 3 :
               b < 1048576 ? 4 : b < 33554432 ? 5 : 6);
  const pb = b << (5 * (12 - len));
  if (topN === 10 && tc === topCount[9] && a === topA[9] &&
      pb >= topB[9]) continue;
  consider(tc, a, pb, -1, len);
}
for (let j = 0; j < ldistinct; j++) {
  const d = ltouched[j] * 4, tc = ltable[d + 3];
  if (topN === 10 && tc < topCount[9]) continue;
  const pos = ltable[d + 1], len = ltable[d + 2];
  let pa = 0, pb = 0;
  for (let q = 0; q < 6; q++) pa = (pa << 5) | (u[pos + q] - 96);
  for (let q = 6; q < 12; q++) pb = (pb << 5) | (u[pos + q] - 96);
  consider(tc, pa, pb, pos, len);
}

let out = '';
for (let j = 0; j < topN; j++) {
  let word;
  if (topPos[j] >= 0) {
    word = buf.toString('latin1', topPos[j], topPos[j] + topLen[j]);
  } else {
    word = '';
    let pa = topA[j], pb = topB[j];
    const chars = new Array(topLen[j]);
    for (let q = 5; q >= 0; q--) { chars[q] = pa & 31; pa >>= 5; }
    for (let q = 11; q >= 6; q--) { chars[q] = pb & 31; pb >>= 5; }
    for (let q = 0; q < topLen[j]; q++) {
      word += String.fromCharCode(96 + chars[q]);
    }
  }
  out += word + ' ' + topCount[j] + '\n';
}
writeFileSync(outDir + '/' + name.replace(/\.in$/, '.out'), out);
process.exit(0);

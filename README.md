# Pyramid Tally

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![node](https://img.shields.io/badge/node-22-brightgreen)](https://nodejs.org)

Top-10 word frequency in Node, built for least CPU: `main.ts` is a
symlink to `main.cjs`, so Node runs the entry as CommonJS and never
loads the TypeScript type-stripper. If a copy step dereferences the
link, the same plain-JavaScript code still runs in `main.ts`.

The engine reads the single input file with zero-copy `readSync`
into a zero-padded buffer, scans words with an unrolled pyramid
(1-12 letters), packs each word as 5-bit letter codes, and counts
split by length: direct counters for 1-3 letters, open-addressing
tables for 4-12, and an exact byte-compare table for 13+ letters,
so hash-collision families and long prefix twins stay exact.
Selection is one pass over distinct entries; only the final ten
words are decoded. Output is `<word> <count>` lines sorted by
count descending, then word ascending.

Run the tests with `node test_entry.cjs` (26/26 against a naive
oracle, including empty input, `constructor`, 3000-letter prefix
twins, and counts past 65,535).

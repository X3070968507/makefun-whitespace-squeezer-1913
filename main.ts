import { readFileSync, writeSync } from "node:fs";

// Whitespace Squeezer: collapse every run of spaces/tabs to a single
// space, trim each line, keep empty lines and the exact line structure.
// Byte-level scan: space (0x20), tab (0x09) and LF (0x0A) are ASCII, and
// every byte of a multibyte UTF-8 sequence is >= 0x80, so non-ASCII text
// passes through untouched.
//
// The normalized output is never longer than the input, and the write
// index never passes the read index (a pending space is only emitted
// after at least one input byte was skipped), so compaction happens
// in place in the input buffer: no second allocation, no zero-fill,
// and the working set stays in cache for large files.
//
// One integer state replaces the earlier pair of booleans, and the
// content branch comes first because most bytes are content. Variants
// benchmarked on 20MB inputs and rejected: run-length copyWithin
// (faster only on very long words, slower on normal wordy text),
// skipping self-copy stores (extra branch per byte), and native
// string/regex normalization (UTF-8 decode plus several passes).
// Output goes through one writeSync, avoiding stream setup and a
// subarray view; a pending separator at EOF is simply never emitted,
// and no newline is added that the input lacked.
const buffer = readFileSync(process.argv[2]);
const length = buffer.length;

let write = 0;
// state: 0 = at line start (trimming leading whitespace),
//        1 = inside line content,
//        2 = a single separator space is pending.
let state = 0;

for (let read = 0; read < length; read++) {
  const byte = buffer[read];
  if (byte !== 0x20 && byte !== 0x09 && byte !== 0x0a) {
    if (state === 2) buffer[write++] = 0x20;
    buffer[write++] = byte;
    state = 1;
  } else if (byte === 0x0a) {
    // End of line: a pending space was trailing whitespace, drop it.
    buffer[write++] = byte;
    state = 0;
  } else if (state === 1) {
    // First space/tab after content: remember one separator; further
    // whitespace in the run, and leading whitespace (state 0), is
    // skipped outright.
    state = 2;
  }
}

writeSync(1, buffer, 0, write);

import { readFileSync } from "node:fs";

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
const buffer = readFileSync(process.argv[2]);
const length = buffer.length;

let write = 0;
let lineHasContent = false;
let pendingSpace = false;

for (let read = 0; read < length; read++) {
  const byte = buffer[read];
  if (byte === 0x0a) {
    // End of line: any pending space was trailing whitespace, drop it.
    pendingSpace = false;
    lineHasContent = false;
    buffer[write++] = byte;
  } else if (byte === 0x20 || byte === 0x09) {
    // Only remember a separator once the line has real content, so
    // leading whitespace is trimmed and runs collapse to one space.
    if (lineHasContent) pendingSpace = true;
  } else {
    if (pendingSpace) {
      buffer[write++] = 0x20;
      pendingSpace = false;
    }
    buffer[write++] = byte;
    lineHasContent = true;
  }
}
// A pending space at EOF was trailing whitespace on the last line: the
// loop never emitted it, and no newline is added that the input lacked.
process.stdout.write(buffer.subarray(0, write));

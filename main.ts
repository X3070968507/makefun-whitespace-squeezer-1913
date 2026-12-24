import { readFileSync } from "node:fs";

// Whitespace Squeezer: collapse every run of spaces/tabs to a single
// space, trim each line, keep empty lines and the exact line structure.
// Byte-level scan: space (0x20), tab (0x09) and LF (0x0A) are ASCII, and
// every byte of a multibyte UTF-8 sequence is >= 0x80, so non-ASCII text
// passes through untouched.
const input = readFileSync(process.argv[2]);
const output = Buffer.alloc(input.length);

let write = 0;
let lineHasContent = false;
let pendingSpace = false;

for (let read = 0; read < input.length; read++) {
  const byte = input[read];
  if (byte === 0x0a) {
    // End of line: any pending space was trailing whitespace, drop it.
    pendingSpace = false;
    lineHasContent = false;
    output[write++] = byte;
  } else if (byte === 0x20 || byte === 0x09) {
    // Only remember a separator once the line has real content, so
    // leading whitespace is trimmed and runs collapse to one space.
    if (lineHasContent) pendingSpace = true;
  } else {
    if (pendingSpace) {
      output[write++] = 0x20;
      pendingSpace = false;
    }
    output[write++] = byte;
    lineHasContent = true;
  }
}
// A pending space at EOF was trailing whitespace on the last line: the
// loop never emitted it, and no newline is added that the input lacked.
process.stdout.write(output.subarray(0, write));

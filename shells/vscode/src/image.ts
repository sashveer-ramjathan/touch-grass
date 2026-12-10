// A picture the meadow asks to have saved (the week's recap card). A page inside VS Code cannot
// download a file, so it sends the picture here; this checks it before anything is written.

/** The largest picture accepted. The recap card is a few hundred kilobytes. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
/** The eight bytes every PNG file starts with. */
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export interface Picture {
  name: string;
  bytes: Uint8Array;
}

/**
 * Reads a picture sent by the meadow. Undefined unless it is a PNG of a sensible size with a plain
 * file name: the name is only a suggestion for the save dialog, but it should not be a path.
 */
export function readPicture(message: Record<string, unknown>): Picture | undefined {
  const { name, data } = message;
  if (typeof name !== 'string' || !/^[a-z0-9][a-z0-9-]{0,80}\.png$/.test(name)) return undefined;
  if (typeof data !== 'string' || data.length > (MAX_IMAGE_BYTES * 4) / 3 + 4) return undefined;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return undefined;
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > MAX_IMAGE_BYTES || PNG.some((byte, at) => bytes[at] !== byte)) return undefined;
  return { name, bytes };
}

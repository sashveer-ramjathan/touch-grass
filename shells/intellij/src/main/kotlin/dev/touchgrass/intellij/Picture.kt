// A picture the meadow asks to have saved (the week's recap card). A page inside the IDE cannot
// download a file, so it sends the picture here; this checks it before anything is written. Follows
// shells/vscode/src/image.ts.

package dev.touchgrass.intellij

import java.util.Base64

/** The largest picture accepted. The recap card is a few hundred kilobytes. */
const val MAX_IMAGE_BYTES = 4 * 1024 * 1024

/** The eight bytes every PNG file starts with. */
private val PNG = byteArrayOf(0x89.toByte(), 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)

private val PLAIN_NAME = Regex("[a-z0-9][a-z0-9-]{0,80}\\.png")
private val BASE64 = Regex("[A-Za-z0-9+/]+={0,2}")

class Picture(val name: String, val bytes: ByteArray)

/**
 * Reads a picture sent by the meadow (the message, once through [Json.parse]). Null unless it is a
 * PNG of a sensible size with a plain file name: the name is only a suggestion for the save dialog,
 * but it should not be a path.
 */
fun readPicture(message: Map<*, *>): Picture? {
  val name = message["name"] as? String ?: return null
  val data = message["data"] as? String ?: return null
  if (!PLAIN_NAME.matches(name)) return null
  // Base64 writes three bytes as four characters, so anything longer than this is too large to decode.
  if (data.length > MAX_IMAGE_BYTES * 4 / 3 + 4 || !BASE64.matches(data)) return null
  val bytes = try {
    Base64.getDecoder().decode(data)
  } catch (_: IllegalArgumentException) {
    return null
  }
  if (bytes.size > MAX_IMAGE_BYTES || bytes.size < PNG.size || PNG.indices.any { bytes[it] != PNG[it] }) return null
  return Picture(name, bytes)
}

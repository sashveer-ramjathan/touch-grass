// A picture from the meadow, tested as shells/vscode/src/test/shell.test.ts tests image.ts.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.Base64

class PictureTest {
  /** The eight bytes a PNG starts with, then "the rest of a picture". */
  private val data = "iVBORw0KGgp0aGUgcmVzdCBvZiBhIHBpY3R1cmU="

  @Test
  fun `a picture from the meadow is saved only if it is a PNG with a plain name`() {
    val picture = readPicture(mapOf("type" to "image", "name" to "touch-grass-week-to-10-december-2026.png", "data" to data))
    assertEquals("touch-grass-week-to-10-december-2026.png", picture?.name)
    assertEquals(29, picture?.bytes?.size)
    assertEquals(0x50.toByte(), picture?.bytes?.get(1))

    for (name in listOf("../x.png", "C:\\x.png", "x/y.png", "x.exe", ".png", "a b.png", "x.png.exe", "X.png", "x.png\n", "", 7.0, null)) {
      assertNull(readPicture(mapOf("name" to name, "data" to data)), name.toString())
    }
    val text = Base64.getEncoder().encodeToString("<svg onload=alert(1)>".toByteArray())
    for (bad in listOf(text, "", "not base64!", "$data\n<script>", "iVBORw0K", "A", "$data=", 7.0, null)) {
      assertNull(readPicture(mapOf("name" to "x.png", "data" to bad)), bad.toString().take(20))
    }
    val huge = Base64.getEncoder().encodeToString(Base64.getDecoder().decode(data) + ByteArray(MAX_IMAGE_BYTES))
    assertNull(readPicture(mapOf("name" to "x.png", "data" to huge)), "too large")
  }

  @Test
  fun `a picture arrives as a message, and one that will not do is still known to be a picture`() {
    val good = readMessage(Json.write(mapOf("type" to "image", "name" to "week.png", "data" to data))) as FromPage.Image
    assertEquals("week.png", good.picture?.name)
    assertEquals(FromPage.Image(null), readMessage("""{"type":"image","name":"../week.png","data":"$data"}"""))
    assertEquals(FromPage.Image(null), readMessage("""{"type":"image"}"""))
  }

  @Test
  fun `the host passes a good picture on with the meadow that sent it, and warns about a bad one`() {
    val warnings = ArrayList<String>()
    val saved = ArrayList<Pair<Page, Picture>>()
    val host = Meadows(null, { MeadowSettings() }, warnings::add, {}, savePicture = { page, picture -> saved.add(page to picture) })
    val page = Page {}
    host.received(page, Json.write(mapOf("type" to "image", "name" to "week.png", "data" to data)))
    assertSame(page, saved.single().first)
    assertEquals("week.png", saved.single().second.name)
    assertTrue(warnings.isEmpty())
    host.received(page, Json.write(mapOf("type" to "image", "name" to "week.exe", "data" to data)))
    assertEquals(1, saved.size)
    assertEquals(listOf("The meadow sent a picture that could not be saved."), warnings)
  }
}

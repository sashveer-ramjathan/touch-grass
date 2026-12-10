// The messages between the page and the IDE: what the page may say, what the IDE says back, and
// that whatever the IDE says is safe to hand to the browser as a script.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class MessagesTest {
  @Test
  fun `the four things a page says are understood`() {
    assertEquals(FromPage.Ready, readMessage("""{"type":"ready"}"""))
    assertEquals(
      FromPage.Progress("""{"xp":5}""", Summary(3, 4, 120)),
      readMessage("""{"type":"progress","json":"{\"xp\":5}","summary":{"level":3,"streak":4,"brushed":120}}"""),
    )
    assertEquals(FromPage.Progress("""{"xp":5}""", null), readMessage("""{"type":"progress","json":"{\"xp\":5}","summary":{"level":"three"}}"""))
    assertEquals(FromPage.Started("gpu", 9000.0, 3.0), readMessage("""{"type":"started","renderer":"gpu","blades":9000,"level":3}"""))
    assertEquals(FromPage.Failed("no WebGL"), readMessage("""{"type":"failed","message":"no WebGL"}"""))
  }

  @Test
  fun `anything else a page says is ignored`() {
    val ignored = listOf(
      "", "ready", "[]", "null", "{}", """{"type":"other"}""", """{"type":7}""",
      // Progress that is not a JSON object is not progress, and must never reach the file.
      """{"type":"progress"}""", """{"type":"progress","json":7}""", """{"type":"progress","json":"[1,2]"}""", """{"type":"progress","json":"not json"}""",
      """{"type":"progress","json":{"xp":5}}""",
    )
    for (text in ignored) assertNull(readMessage(text), text)
    // Longer than the largest picture a page may send: not read at all.
    assertNull(readMessage("""{"type":"failed","message":"${"x".repeat(2 * MAX_IMAGE_BYTES)}"}"""), "a message far too long")
  }

  @Test
  fun `the settings reach the page tidied, as the VS Code extension sends them`() {
    val typed = MeadowSettings(frameRate = 500, renderer = "vulkan", region = "  HighVeld ", showStats = true, city = "  Cape Town ")
    assertEquals(MeadowSettings(240, "auto", "highveld", true, "Cape Town"), typed.tidy())
    assertEquals(0, MeadowSettings(frameRate = -5).tidy().frameRate)
    assertEquals(
      """{"type":"settings","settings":{"frameRate":60,"renderer":"auto","region":"","showStats":false,"city":""}}""",
      settingsMessage(MeadowSettings()),
    )
    assertEquals(
      """{"type":"settings","settings":{"frameRate":30,"renderer":"software","region":"iceland","showStats":true,"city":"Reykjavik"}}""",
      settingsMessage(MeadowSettings(30, "software", "Iceland", true, "Reykjavik ")),
    )
  }

  @Test
  fun `what the host says is written as web host js reads it`() {
    assertEquals(
      """{"type":"init","progress":"{\"xp\":5}","settings":{"frameRate":60,"renderer":"auto","region":"","showStats":false,"city":""},"limit":1800000000}""",
      initMessage("""{"xp":5}""", MeadowSettings(), 1_800_000_000),
    )
    assertEquals("""{"type":"init","progress":"","settings":{"frameRate":60,"renderer":"auto","region":"","showStats":false,"city":""},"limit":0}""", initMessage("", MeadowSettings(), 0))
    assertEquals("""{"type":"merge","json":"{\"xp\":9}"}""", mergeMessage("""{"xp":9}"""))
    assertEquals("""{"type":"merge","json":"{\"xp\":9}","reply":true}""", mergeMessage("""{"xp":9}""", reply = true))
    assertEquals("""{"type":"limit","limit":0}""", limitMessage(0))
  }

  @Test
  fun `progress full of awkward characters is embedded in the script safely`() {
    // Progress as another host might have saved it: quotes, a closing script tag, a comment opener,
    // the two line separators JavaScript once ended a line on, a backslash at the very end.
    // (  and   are the characters themselves here, as they would be in the file.)
    val progress =
      "{\"city\":\"\\\"; alert(1); //\",\"note\":\"</script><script>alert(2)</script><!--\",\"sep\":\"a b c\",\"quote\":\"'`\${x}\",\"end\":\"\\\\\"}"
    assertTrue(looksLikeProgress(progress))
    val saved = Json.parse(progress) as Map<*, *>
    assertEquals("\"; alert(1); //", saved["city"])
    assertEquals("a b c", saved["sep"])
    assertEquals("\\", saved["end"])

    for (message in listOf(initMessage(progress, MeadowSettings(city = "</script> "), 0), mergeMessage(progress, reply = true))) {
      val script = postMessageScript(message)
      val start = "window.postMessage("
      val end = """, "https://touch-grass.local");"""
      assertTrue(script.startsWith(start) && script.endsWith(end), script)
      assertTrue(script.all { it in ' '..'~' }, "only printable ASCII reaches the browser")
      for (unwanted in listOf("</script", "<!--", "<", ">", " ", " ")) assertFalse(unwanted in script, "$unwanted in $script")

      // What is between the brackets is still exactly the message, and the progress in it is
      // still exactly the progress: nothing was lost in making it safe.
      val sent = Json.parse(script.substring(start.length, script.length - end.length)) as Map<*, *>
      assertEquals(Json.parse(message), sent)
      assertEquals(progress, sent["progress"] ?: sent["json"])
    }
  }

  @Test
  fun `a string cannot close itself inside the script`() {
    val script = postMessageScript(Json.write(mapOf("type" to "merge", "json" to "\"); alert(1); (\"")))
    // Every quote that came from the text is escaped, so the only bare quotes are the ones that
    // open and close strings: an even number, and the text between them never ends early.
    assertEquals(0, Regex("""(?<!\\)"""").findAll(script).count() % 2)
    assertTrue("""\"); alert(1); (\"""" in script, script)
  }
}

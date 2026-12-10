// The status bar text, tested as shells/vscode/src/test/shell.test.ts tests summary.ts.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class SummaryTest {
  @Test
  fun `the status bar shows level and streak once the meadow has reported them`() {
    assertEquals("Touch grass", statusText(null).text)
    assertEquals("Open the meadow", statusText(null).tooltip)
    assertEquals("Lv 4 · 1 day", statusText(Summary(4, 1, 4081)).text)
    assertEquals("Lv 9 · 12 days", statusText(Summary(9, 12, 0)).text)
    assertEquals("Lv 1 · 0 days", statusText(Summary(1, 0, 0)).text)
    val tooltip = statusText(Summary(4, 1, 4081)).tooltip
    assertTrue(tooltip.contains("4,081 blades"), tooltip)
    assertTrue(tooltip.contains("level 4, 1 day in a row"), tooltip)
  }

  @Test
  fun `a summary that is not three sensible numbers is ignored`() {
    assertEquals(Summary(4, 2, 10), readSummary(Json.parse("""{"level":4.9,"streak":2,"brushed":10,"extra":true}""")))
    val bad = listOf("null", "\"x\"", "{}", "[4,2,10]", """{"level":1,"streak":1}""", """{"level":"1","streak":1,"brushed":1}""", """{"level":-1,"streak":1,"brushed":1}""", """{"level":null,"streak":1,"brushed":1}""")
    for (text in bad) assertNull(readSummary(Json.parse(text)), text)
    assertNull(readSummary(mapOf("level" to Double.NaN, "streak" to 1.0, "brushed" to 1.0)))
    assertNull(readSummary(mapOf("level" to Double.POSITIVE_INFINITY, "streak" to 1.0, "brushed" to 1.0)))
  }

  @Test
  fun `the summary is remembered as text and read back`() {
    val summary = Summary(7, 31, 1_234_567)
    assertEquals(summary, readSummaryText(summary.toJson()))
    for (text in listOf(null, "", "nonsense", "{}", "7")) assertNull(readSummaryText(text), text)
  }
}

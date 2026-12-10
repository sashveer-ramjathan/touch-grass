// The JSON reader must accept exactly what JSON.parse accepts, and the writer's output must be safe
// to put into a script.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class JsonTest {
  @Test
  fun `JSON is read as JavaScript reads it`() {
    assertEquals(mapOf("a" to 1.0, "b" to listOf(true, false, null), "c" to mapOf("d" to "e")), Json.parse("""{"a":1,"b":[true,false,null],"c":{"d":"e"}}"""))
    assertEquals(emptyMap<String, Any?>(), Json.parse(" { } "))
    assertEquals(emptyList<Any?>(), Json.parse("\t[\r\n]"))
    assertEquals(-12.5e3, Json.parse("-12.5E+3"))
    assertEquals(0.0, Json.parse("0"))
    assertEquals("a\"b\\c/d\n\u00e9\u2028", Json.parse(""""a\"b\\c\/d\n\u00E9\u2028""""))
    assertEquals("\ud83c\udf31", Json.parse(""""\ud83c\udf31""""))
    assertEquals(mapOf("a" to 2.0), Json.parse("""{"a":1,"a":2}"""))
  }

  @Test
  fun `what is not JSON is refused`() {
    val bad = listOf(
      "", " ", "{", "}", "[1,]", "{\"a\":1,}", "{a:1}", "{'a':1}", "[1 2]", "01", "1.", ".5", "+1", "1e", "0x10", "NaN", "Infinity",
      "tru", "True", "nul", "\"abc", "\"a\nb\"", "\"\\x41\"", "\"\\u12\"", "\"\\u12G4\"", "{} {}", "[] x", "// note\n{}", "\uFEFF{}",
      "{\"a\"}", "{\"a\":}", "[,1]", "'a'",
    )
    for (text in bad) assertThrows(NotJson::class.java, { Json.parse(text) }, text)
  }

  @Test
  fun `nesting deep enough to exhaust the stack is refused, not followed`() {
    assertThrows(NotJson::class.java) { Json.parse("[".repeat(100_000)) }
    val deep = "[".repeat(50) + "]".repeat(50)
    assertTrue(Json.parse(deep) is List<*>)
  }

  @Test
  fun `values are written as JSON`() {
    val value = mapOf("type" to "init", "limit" to 0L, "rate" to 60, "half" to 0.5, "whole" to 3.0, "on" to true, "none" to null, "list" to listOf(1, "two"))
    assertEquals("""{"type":"init","limit":0,"rate":60,"half":0.5,"whole":3,"on":true,"none":null,"list":[1,"two"]}""", Json.write(value))
    assertEquals("null", Json.write(Double.NaN))
    assertEquals(""""a\"b\\c"""", Json.write("a\"b\\c"))
  }

  @Test
  fun `what is written reads back the same`() {
    val text = "quotes \" ' ` and \\ and </script> <!-- & \u2028\u2029 \u0000\n\t \u00e9 \ud83c\udf31 \ud83c alone"
    val value = mapOf("text" to text, "nested" to listOf(mapOf(text to 1.0)))
    assertEquals(value, Json.parse(Json.write(value)))
  }

  @Test
  fun `what is written cannot end a script or a string`() {
    val written = Json.write(listOf("</script><script>alert(1)</script>", "<!--", "]]>", "a\u2028b\u2029c", "\u0000\u001f\u007f", "é\ud83c\udf31", "\udf31"))
    assertTrue(written.all { it in ' '..'~' }, written)
    for (unwanted in listOf("<", ">", "&", "\u2028", "\u2029")) assertTrue(unwanted !in written, written)
    // Inside the strings the only quotes left are the escaped ones.
    assertEquals(14, Regex("""(?<!\\)"""").findAll(written).count())
  }
}

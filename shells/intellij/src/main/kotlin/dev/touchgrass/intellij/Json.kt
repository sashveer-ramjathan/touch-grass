// A small JSON reader and writer, so the plugin needs no library beyond the platform.
//
// The reader is strict: it accepts what JSON.parse accepts and nothing more. That matters because
// progress is checked with it before it is written to the file the terminal app and the VS Code
// extension also read, and they must all agree on what counts as progress.
//
// The writer produces plain ASCII, with every character that could end a string or a script
// escaped, so its output can be put straight into JavaScript that is handed to the browser.

package dev.touchgrass.intellij

/** Thrown by [Json.parse] for text that is not JSON. */
class NotJson(message: String) : Exception(message)

object Json {
  /** Saved progress is a few levels deep. This only stops garbage from exhausting the stack. */
  private const val MAX_DEPTH = 200

  /**
   * Reads JSON text. Objects become maps (in the order written), arrays lists, numbers doubles (as
   * in JavaScript); strings, booleans and null are themselves.
   */
  @Throws(NotJson::class)
  fun parse(text: String): Any? {
    val reader = Reader(text)
    val value = reader.value(0)
    reader.space()
    if (!reader.atEnd()) reader.fail("something follows the value")
    return value
  }

  /** Writes maps, lists, strings, numbers, booleans and null as JSON. */
  fun write(value: Any?): String = StringBuilder().also { write(value, it) }.toString()

  private fun write(value: Any?, out: StringBuilder) {
    when (value) {
      null -> out.append("null")
      is Boolean -> out.append(value)
      is String -> string(value, out)
      is Int, is Long -> out.append(value)
      is Number -> number(value.toDouble(), out)
      is Map<*, *> -> {
        out.append('{')
        var first = true
        for ((key, item) in value) {
          if (!first) out.append(',')
          first = false
          string(key.toString(), out)
          out.append(':')
          write(item, out)
        }
        out.append('}')
      }
      is Iterable<*> -> {
        out.append('[')
        var first = true
        for (item in value) {
          if (!first) out.append(',')
          first = false
          write(item, out)
        }
        out.append(']')
      }
      else -> throw IllegalArgumentException("cannot write ${value.javaClass.name} as JSON")
    }
  }

  private fun number(value: Double, out: StringBuilder) {
    when {
      // JSON has no way to write these; JSON.stringify writes null too.
      value.isNaN() || value.isInfinite() -> out.append("null")
      value == Math.rint(value) && Math.abs(value) < 1e15 -> out.append(value.toLong())
      else -> out.append(value)
    }
  }

  private fun string(value: String, out: StringBuilder) {
    out.append('"')
    for (char in value) {
      when {
        char == '"' -> out.append("\\\"")
        char == '\\' -> out.append("\\\\")
        // '<', '>' and '&' cannot then spell "</script>" or "<!--"; anything outside printable
        // ASCII (control characters, U+2028, a surrogate without its partner) could be mangled or
        // end a line on its way to the browser, so it goes as an escape as well.
        char < ' ' || char > '~' || char == '<' || char == '>' || char == '&' -> {
          out.append("\\u")
          val hex = char.code.toString(16)
          repeat(4 - hex.length) { out.append('0') }
          out.append(hex)
        }
        else -> out.append(char)
      }
    }
    out.append('"')
  }

  private class Reader(private val text: String) {
    private var at = 0

    fun atEnd(): Boolean = at >= text.length

    fun fail(problem: String): Nothing = throw NotJson("not JSON at character $at: $problem")

    fun space() {
      while (at < text.length && (text[at] == ' ' || text[at] == '\t' || text[at] == '\n' || text[at] == '\r')) at++
    }

    fun value(depth: Int): Any? {
      if (depth > MAX_DEPTH) fail("nested too deeply")
      space()
      if (atEnd()) fail("the text ends where a value should be")
      return when (val char = text[at]) {
        '{' -> map(depth)
        '[' -> list(depth)
        '"' -> string()
        't' -> word("true", true)
        'f' -> word("false", false)
        'n' -> word("null", null)
        else -> if (char == '-' || char in '0'..'9') number() else fail("unexpected '$char'")
      }
    }

    private fun word(word: String, value: Any?): Any? {
      if (!text.startsWith(word, at)) fail("unexpected '${text[at]}'")
      at += word.length
      return value
    }

    private fun map(depth: Int): Map<String, Any?> {
      val map = LinkedHashMap<String, Any?>()
      at++
      space()
      if (at < text.length && text[at] == '}') {
        at++
        return map
      }
      while (true) {
        space()
        if (atEnd() || text[at] != '"') fail("a name should be here")
        val name = string()
        space()
        if (atEnd() || text[at] != ':') fail("a ':' should be here")
        at++
        // A name given twice keeps its last value, as in JavaScript.
        map[name] = value(depth + 1)
        space()
        if (atEnd()) fail("the object is not closed")
        when (text[at++]) {
          ',' -> continue
          '}' -> return map
          else -> {
            at--
            fail("a ',' or '}' should be here")
          }
        }
      }
    }

    private fun list(depth: Int): List<Any?> {
      val list = ArrayList<Any?>()
      at++
      space()
      if (at < text.length && text[at] == ']') {
        at++
        return list
      }
      while (true) {
        list.add(value(depth + 1))
        space()
        if (atEnd()) fail("the array is not closed")
        when (text[at++]) {
          ',' -> continue
          ']' -> return list
          else -> {
            at--
            fail("a ',' or ']' should be here")
          }
        }
      }
    }

    private fun string(): String {
      val out = StringBuilder()
      at++
      while (true) {
        if (atEnd()) fail("the string is not closed")
        val char = text[at++]
        when {
          char == '"' -> return out.toString()
          char < ' ' -> {
            at--
            fail("a control character inside a string")
          }
          char != '\\' -> out.append(char)
          else -> {
            if (atEnd()) fail("the string is not closed")
            when (val escaped = text[at++]) {
              '"', '\\', '/' -> out.append(escaped)
              'b' -> out.append('\b')
              'f' -> out.append('\u000C')
              'n' -> out.append('\n')
              'r' -> out.append('\r')
              't' -> out.append('\t')
              'u' -> {
                if (at + 4 > text.length) fail("a \\u escape is cut short")
                var code = 0
                repeat(4) {
                  val digit = Character.digit(text[at], 16)
                  // Character.digit also knows digits of other scripts; JSON means ASCII ones.
                  if (digit < 0 || text[at] > 'f') fail("a \\u escape needs four hex digits")
                  code = code * 16 + digit
                  at++
                }
                out.append(code.toChar())
              }
              else -> {
                at--
                fail("unknown escape '\\$escaped'")
              }
            }
          }
        }
      }
    }

    private fun number(): Double {
      val start = at
      if (text[at] == '-') at++
      if (atEnd()) fail("a number is cut short")
      if (text[at] == '0') {
        at++
      } else if (text[at] in '1'..'9') {
        digits()
      } else {
        fail("a digit should be here")
      }
      if (at < text.length && text[at] == '.') {
        at++
        digits()
      }
      if (at < text.length && (text[at] == 'e' || text[at] == 'E')) {
        at++
        if (at < text.length && (text[at] == '+' || text[at] == '-')) at++
        digits()
      }
      return text.substring(start, at).toDouble()
    }

    private fun digits() {
      val start = at
      while (at < text.length && text[at] in '0'..'9') at++
      if (at == start) fail("a digit should be here")
    }
  }
}

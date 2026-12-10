// Where progress is kept between sessions. The terminal app (crates/grass-tui/src/store.rs) and the
// VS Code extension (shells/vscode/src/state.ts) keep it in the same file, in the same way, so every
// host shows one level and one streak. This file follows state.ts function by function.
//
// Everything here reads or writes the disk: call it from a background thread, never the UI thread.

package dev.touchgrass.intellij

import java.io.IOException
import java.nio.charset.StandardCharsets
import java.nio.file.AtomicMoveNotSupportedException
import java.nio.file.Files
import java.nio.file.NoSuchFileException
import java.nio.file.Path
import java.nio.file.StandardCopyOption

/** Saved progress is a few hundred bytes. Anything far larger is not progress. */
const val MAX_BYTES = 1024 * 1024

/** The kinds of machine that keep the state file in different places. */
enum class Os {
  WINDOWS, MAC, LINUX;

  companion object {
    fun current(name: String = System.getProperty("os.name").orEmpty()): Os {
      val lower = name.lowercase()
      return when {
        lower.startsWith("windows") -> WINDOWS
        lower.startsWith("mac") || lower.startsWith("darwin") -> MAC
        else -> LINUX
      }
    }
  }
}

/**
 * The state file: `TOUCHGRASS_STATE` if set, otherwise the platform's usual place for app data.
 * Null when the environment does not say where that is.
 */
fun statePath(env: (String) -> String?, os: Os): String? {
  val get = { name: String -> env(name)?.takeIf { it.isNotEmpty() } }
  val separator = if (os == Os.WINDOWS) '\\' else '/'
  // Joined as text, not with java.nio, so the answer for one kind of machine can be worked out (and
  // tested) on another. A folder given with a separator at its end must not get a second one.
  val join = { first: String, rest: List<String> ->
    (listOf(first.trimEnd('/', separator)) + rest).joinToString(separator.toString())
  }
  get("TOUCHGRASS_STATE")?.let { return it }
  val base = when (os) {
    Os.WINDOWS -> get("APPDATA")
    Os.MAC -> get("HOME")?.let { join(it, listOf("Library", "Application Support")) }
    Os.LINUX -> get("XDG_STATE_HOME") ?: get("HOME")?.let { join(it, listOf(".local", "state")) }
  }
  return base?.let { join(it, listOf("touch-grass", "state.json")) }
}

/** True if `text` could be saved progress: a JSON object of a sensible size. */
fun looksLikeProgress(text: Any?): Boolean {
  if (text !is String || text.isEmpty() || text.length > MAX_BYTES) return false
  return try {
    Json.parse(text) is Map<*, *>
  } catch (_: NotJson) {
    false
  }
}

/** What [loadState] found: the progress as text, and what went wrong, if anything did. */
data class Loaded(val progress: String, val problem: String? = null)

/**
 * Loads saved progress as text. A missing file is a fresh start (an empty string). A file that is
 * not progress is moved aside, not overwritten, and `problem` says what happened.
 */
fun loadState(file: Path): Loaded {
  val text = try {
    read(file)
  } catch (_: NoSuchFileException) {
    return Loaded("")
  } catch (error: IOException) {
    return Loaded("", "Could not read $file: ${message(error)}")
  }
  if (looksLikeProgress(text)) return Loaded(text)
  val aside = file.resolveSibling("${file.fileName}.unreadable")
  return try {
    Files.move(file, aside, StandardCopyOption.REPLACE_EXISTING)
    Loaded("", "Saved progress was not readable. It was moved to $aside.")
  } catch (error: IOException) {
    Loaded("", "Saved progress was not readable, and it could not be moved aside: ${message(error)}")
  }
}

/** Saves progress by writing a new file and swapping it in, so a crash cannot leave half a file. */
@Throws(IOException::class)
fun saveState(file: Path, progress: String) {
  if (!looksLikeProgress(progress)) throw IOException("refusing to save something that is not progress")
  file.parent?.let { Files.createDirectories(it) }
  val temp = file.resolveSibling("${file.fileName}.tmp")
  Files.write(temp, progress.toByteArray(StandardCharsets.UTF_8))
  try {
    Files.move(temp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
  } catch (_: AtomicMoveNotSupportedException) {
    // Some network drives cannot swap a file in one step. A plain replace is the best left.
    Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING)
  }
}

/** The saved progress as it is on disk now, or "" if there is none that can be read. */
fun peekState(file: Path): String {
  return try {
    read(file).takeIf(::looksLikeProgress).orEmpty()
  } catch (_: IOException) {
    ""
  }
}

/** What [saveStep] says to do with progress a meadow wants saved. */
enum class Step { MERGE, WRITE, SKIP }

/**
 * What to do with progress a meadow wants saved. `disk` is what the file holds now and `known` is
 * what this IDE last read from it or wrote to it. If they differ, another host (the terminal app,
 * VS Code) has saved since: the meadow must fold that in first, or it would be lost.
 */
fun saveStep(wanted: String, disk: String, known: String): Step {
  if (disk.isNotEmpty() && disk != known) return Step.MERGE
  return if (wanted == disk) Step.SKIP else Step.WRITE
}

/** A usage limit lasts at most five hours: an older note of one is stale. */
const val LIMIT_WINDOW_SECS = 5 * 60 * 60

/** Where the Claude Code plugin notes that a usage limit was reached: next to the state file. */
fun limitPath(file: Path): Path = file.resolveSibling("claude-limit")

private val LIMIT_NOTE = Regex("[0-9]{1,12}")

/**
 * When the usage limit that is running now was reached, in seconds since 1970, as the Claude Code
 * plugin noted it. 0 if there is no note, or it is stale, or it is not a time.
 */
fun readLimit(file: Path, now: Double = System.currentTimeMillis() / 1000.0): Long {
  val text = try {
    val note = limitPath(file)
    // The note is a dozen digits. Anything long is not one, and is not worth reading in.
    if (Files.size(note) > 1024) return 0
    String(Files.readAllBytes(note), StandardCharsets.UTF_8).trim { it.isWhitespace() || it == '﻿' }
  } catch (_: IOException) {
    return 0
  }
  val reached = if (LIMIT_NOTE.matches(text)) text.toLong() else 0L
  // A note from a clock a minute ahead of this one is still believed; one from further on is not.
  return if (reached > 0 && reached <= now + 60 && now - reached < LIMIT_WINDOW_SECS) reached else 0L
}

/**
 * The file as text. A file far too large to be progress is not read in whole: only enough of it
 * that what comes back is still too long to pass [looksLikeProgress].
 */
@Throws(IOException::class)
private fun read(file: Path): String {
  // UTF-8 takes at most three bytes for each unit of a string's length, so this many bytes always
  // decode to more than MAX_BYTES units.
  val enough = 3 * MAX_BYTES + 3
  Files.newInputStream(file).use { stream ->
    return String(stream.readNBytes(enough), StandardCharsets.UTF_8)
  }
}

private fun message(error: Exception): String {
  val said = error.message
  return if (said.isNullOrEmpty()) error.javaClass.simpleName else "${error.javaClass.simpleName}: $said"
}

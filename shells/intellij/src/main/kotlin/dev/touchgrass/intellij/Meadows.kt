// What the host does with what the open meadows say: hands a new one its progress and settings,
// writes progress to the shared file, and keeps the other meadows and the other hosts in step. It
// is the message handling of shells/vscode/src/extension.ts, kept free of IDE classes so it can be
// tested without an IDE.
//
// It reads and writes the state file, and is not thread-safe: MeadowService calls it from one
// background thread, one call after another. That is also what makes saves run one at a time, so
// two never write the temporary file at once.

package dev.touchgrass.intellij

import java.nio.file.Path

/** An open meadow, as far as the host is concerned: somewhere to send a message (JSON text). */
fun interface Page {
  fun post(message: String)
}

class Meadows(
  /** The state file, or null if the environment does not say where to keep one. */
  private val file: Path?,
  private val settings: () -> MeadowSettings,
  /** Tells the player about a problem. Called at most once: one warning is enough to know by. */
  private val warn: (String) -> Unit,
  /** Called with the numbers for the status bar each time a meadow reports them. */
  private val showSummary: (Summary) -> Unit,
  /** Called when a meadow has drawn its first frame. */
  private val started: (FromPage.Started) -> Unit = {},
  /** Called with a picture a meadow wants saved, and the meadow that asked. */
  private val savePicture: (Page, Picture) -> Unit = { _, _ -> },
  /** The time in seconds since 1970. */
  private val now: () -> Double = { System.currentTimeMillis() / 1000.0 },
) {
  private val open = LinkedHashSet<Page>()
  private var warned = false

  /** What this IDE last read from the state file or wrote to it. */
  private var known = ""

  /** The Claude limit the open meadows have been told about. */
  private var toldLimit = 0L

  fun opened(page: Page) {
    open.add(page)
  }

  fun closed(page: Page) {
    open.remove(page)
  }

  /** The settings changed: every open meadow is told. */
  fun settingsChanged() {
    val message = settingsMessage(settings())
    for (page in open) page.post(message)
  }

  /** Answers one message from a meadow. */
  fun received(page: Page, text: String) {
    when (val message = readMessage(text)) {
      null -> {}
      is FromPage.Started -> started(message)
      is FromPage.Failed -> warnOnce("The meadow could not start: ${message.message.take(300)}")
      // The recap card: a page in here cannot download a file, so it is saved for it.
      is FromPage.Image -> message.picture?.let { savePicture(page, it) } ?: warnOnce("The meadow sent a picture that could not be saved.")
      FromPage.Ready -> {
        val loaded = if (file != null) loadState(file) else Loaded("", "No folder to keep progress in was found, so it will not be saved.")
        loaded.problem?.let(::warnOnce)
        known = loaded.progress
        toldLimit = if (file != null) readLimit(file, now()) else 0
        page.post(initMessage(loaded.progress, settings(), toldLimit))
      }
      is FromPage.Progress -> {
        message.summary?.let(showSummary)
        if (file == null) return
        try {
          save(file, page, message.json)
        } catch (error: Exception) {
          warnOnce("Progress could not be saved: ${error.message ?: error.javaClass.simpleName}")
        }
      }
    }
  }

  private fun save(file: Path, page: Page, json: String) {
    val disk = peekState(file)
    val step = saveStep(json, disk, known)
    if (step == Step.MERGE) {
      // Another host saved since this IDE last looked. The meadow folds that in and sends the
      // result straight back, and that is what gets written.
      known = disk
      page.post(mergeMessage(disk, reply = true))
      return
    }
    if (step == Step.WRITE) {
      saveState(file, json)
      known = json
      // The other meadows in this IDE keep their own copy: tell them.
      for (other in open) if (other !== page) other.post(mergeMessage(json))
    }
    val limit = readLimit(file, now())
    if (limit != toldLimit) {
      toldLimit = limit
      for (each in open) each.post(limitMessage(limit))
    }
  }

  /** Tells the player about a problem, unless one has been told already. */
  fun warnOnce(problem: String) {
    if (warned) return
    warned = true
    warn(problem)
  }
}

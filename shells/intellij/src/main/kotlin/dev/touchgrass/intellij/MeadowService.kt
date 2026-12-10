// The one host for every meadow open in this IDE, whichever project window it is in. It takes what
// the pages say off the browser's thread, does the file work on a single background thread, and
// puts what comes of it where the player sees it: the status bar, a save dialog for a picture and,
// if something went wrong, a notification. The rules themselves are in Meadows.kt.

package dev.touchgrass.intellij

import com.intellij.ide.util.PropertiesComponent
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.diagnostic.thisLogger
import com.intellij.openapi.fileChooser.FileChooserFactory
import com.intellij.openapi.fileChooser.FileSaverDescriptor
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.wm.WindowManager
import com.intellij.util.concurrency.AppExecutorUtil
import java.nio.file.Files
import java.nio.file.InvalidPathException
import java.nio.file.Path
import java.nio.file.Paths

@Service(Service.Level.APP)
class MeadowService {
  /** One thread at a time, in order: file work stays off the UI thread and saves never overlap. */
  private val queue = AppExecutorUtil.createBoundedApplicationPoolExecutor("Touch Grass", 1)

  private val meadows = Meadows(
    file = stateFile(),
    settings = { TouchGrassSettings.getInstance().current() },
    warn = { problem -> tell(problem, NotificationType.WARNING) },
    showSummary = ::show,
    started = { thisLogger().info("The meadow started: ${it.renderer} renderer, ${it.blades.toLong()} blades, level ${it.level.toLong()}") },
    savePicture = ::save,
  )

  /** The numbers the status bar shows: the last ones a meadow reported, kept between IDE restarts. */
  @Volatile
  var summary: Summary? = readSummaryText(PropertiesComponent.getInstance().getValue(SUMMARY_KEY))
    private set

  fun opened(page: Page) = queue.execute { meadows.opened(page) }

  fun closed(page: Page) = queue.execute { meadows.closed(page) }

  /** A page said something (JSON text). */
  fun received(page: Page, text: String) = queue.execute {
    try {
      meadows.received(page, text)
    } catch (error: Exception) {
      // Nothing a page says should be able to stop the queue that serves the others.
      thisLogger().warn("Touch Grass could not handle a message from the meadow", error)
    }
  }

  /** The settings page was applied. */
  fun settingsChanged() = queue.execute { meadows.settingsChanged() }

  private fun show(latest: Summary) {
    if (latest == summary) return
    summary = latest
    ApplicationManager.getApplication().invokeLater {
      PropertiesComponent.getInstance().setValue(SUMMARY_KEY, latest.toJson())
      for (project in ProjectManager.getInstance().openProjects) {
        WindowManager.getInstance().getStatusBar(project)?.updateWidget(StatusWidget.ID)
      }
    }
  }

  /** Asks where to save a picture (on the UI thread), then writes it (off it again). */
  private fun save(page: Page, picture: Picture) {
    val project = (page as? MeadowPanel)?.project
    ApplicationManager.getApplication().invokeLater {
      if (project != null && project.isDisposed) return@invokeLater
      val home: Path? = System.getProperty("user.home")?.let(Paths::get)
      val dialog = FileChooserFactory.getInstance().createSaveFileDialog(FileSaverDescriptor("Save the Recap Card", "", "png"), project)
      val target = dialog.save(home, picture.name)?.file?.toPath() ?: return@invokeLater
      queue.execute {
        try {
          Files.write(target, picture.bytes)
          // If it went into a project folder, the IDE should see it without being asked to look.
          LocalFileSystem.getInstance().refreshAndFindFileByNioFile(target)
          tell("Saved $target", NotificationType.INFORMATION)
        } catch (error: Exception) {
          meadows.warnOnce("The picture could not be saved: ${error.message ?: error.javaClass.simpleName}")
        }
      }
    }
  }

  private fun tell(text: String, type: NotificationType) = Notification(NOTIFICATIONS, "Touch Grass", text, type).notify(null)

  private fun stateFile(): Path? {
    val path = statePath(System::getenv, Os.current()) ?: return null
    return try {
      Paths.get(path)
    } catch (_: InvalidPathException) {
      null
    }
  }

  companion object {
    /** The notification group declared in plugin.xml. */
    private const val NOTIFICATIONS = "Touch Grass"
    private const val SUMMARY_KEY = "dev.touchgrass.summary"

    fun getInstance(): MeadowService = service()
  }
}

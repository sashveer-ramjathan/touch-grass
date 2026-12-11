// The "Touch Grass" tool window. The IDE calls this the first time the tool window is shown, so no
// browser is started for people who never open it.

package dev.touchgrass.intellij

import com.intellij.openapi.diagnostic.thisLogger
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowFactory
import com.intellij.ui.components.JBLabel
import com.intellij.ui.content.ContentFactory
import com.intellij.ui.jcef.JBCefApp
import javax.swing.JComponent
import javax.swing.SwingConstants

class MeadowToolWindowFactory : ToolWindowFactory, DumbAware {
  override fun createToolWindowContent(project: Project, toolWindow: ToolWindow) {
    val content = ContentFactory.getInstance().createContent(meadow(project, toolWindow), "", false)
    toolWindow.contentManager.addContent(content)
  }

  /** The meadow, or a line saying why there is none: some IDE runtimes come without a browser. */
  private fun meadow(project: Project, toolWindow: ToolWindow): JComponent =
    try {
      if (JBCefApp.isSupported()) {
        MeadowPanel(project, toolWindow.disposable).component
      } else {
        JBLabel("The meadow needs the IDE's embedded browser (JCEF), and this IDE is running without it.", SwingConstants.CENTER)
      }
    } catch (error: Exception) {
      unopened(error)
    } catch (error: LinkageError) {
      // The browser's classes are not where this build of the plugin expects them. Version 1.0.1 met
      // this in 2026.2, and the IDE showed a stack trace: an Error is not an Exception.
      unopened(error)
    }

  private fun unopened(error: Throwable): JComponent {
    thisLogger().warn("Touch Grass could not start the embedded browser", error)
    return JBLabel("The meadow could not be opened: ${error.message ?: error.javaClass.simpleName}", SwingConstants.CENTER)
  }

  companion object {
    /** The tool window's id, as plugin.xml declares it. */
    const val ID = "Touch Grass"
  }
}

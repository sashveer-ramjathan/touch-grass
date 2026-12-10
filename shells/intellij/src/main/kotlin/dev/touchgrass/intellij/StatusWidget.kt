// Level and streak in the status bar, as the VS Code extension shows them. Clicking opens the
// meadow. The IDE's own status bar menu (right-click) hides or shows it, so it needs no setting.

package dev.touchgrass.intellij

import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.StatusBarWidget
import com.intellij.openapi.wm.StatusBarWidgetFactory
import com.intellij.openapi.wm.ToolWindowManager
import com.intellij.util.Consumer
import java.awt.Component
import java.awt.event.MouseEvent

class StatusWidgetFactory : StatusBarWidgetFactory {
  override fun getId(): String = StatusWidget.ID

  override fun getDisplayName(): String = "Touch Grass"

  override fun createWidget(project: Project): StatusBarWidget = StatusWidget(project)
}

/** MeadowService asks the status bar to redraw this whenever a meadow reports new numbers. */
class StatusWidget(private val project: Project) : StatusBarWidget, StatusBarWidget.TextPresentation {
  override fun ID(): String = ID

  override fun getPresentation(): StatusBarWidget.WidgetPresentation = this

  override fun getText(): String = statusText(MeadowService.getInstance().summary).text

  override fun getTooltipText(): String = statusText(MeadowService.getInstance().summary).tooltip

  override fun getAlignment(): Float = Component.CENTER_ALIGNMENT

  override fun getClickConsumer(): Consumer<MouseEvent> = Consumer {
    ToolWindowManager.getInstance(project).getToolWindow(MeadowToolWindowFactory.ID)?.activate(null)
  }

  companion object {
    const val ID = "dev.touchgrass.status"
  }
}

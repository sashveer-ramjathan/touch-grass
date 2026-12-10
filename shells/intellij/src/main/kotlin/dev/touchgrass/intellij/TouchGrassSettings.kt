// The plugin's settings, kept by the IDE with its other settings (touch-grass.xml). SettingsPage.kt
// is the page that edits them; they are the same five the VS Code extension has.

package dev.touchgrass.intellij

import com.intellij.openapi.components.PersistentStateComponent
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.SettingsCategory
import com.intellij.openapi.components.State
import com.intellij.openapi.components.Storage
import com.intellij.openapi.components.service

@Service(Service.Level.APP)
@State(name = "TouchGrass", storages = [Storage("touch-grass.xml")], category = SettingsCategory.TOOLS)
class TouchGrassSettings : PersistentStateComponent<TouchGrassSettings.Options> {
  /** The settings as the IDE stores them. The defaults are those of [MeadowSettings]. */
  class Options {
    var frameRate: Int = 60
    var renderer: String = "auto"
    var region: String = ""
    var city: String = ""
    var showStats: Boolean = false
  }

  private var options = Options()

  override fun getState(): Options = options

  override fun loadState(state: Options) {
    options = state
  }

  /** The settings as the meadow is told them. */
  fun current(): MeadowSettings =
    MeadowSettings(options.frameRate, options.renderer, options.region, options.showStats, options.city).tidy()

  companion object {
    fun getInstance(): TouchGrassSettings = service()
  }
}

// The settings page, under Tools | Touch Grass. Applying it tells every open meadow straight away.

package dev.touchgrass.intellij

import com.intellij.openapi.options.BoundConfigurable
import com.intellij.openapi.ui.DialogPanel
import com.intellij.ui.dsl.builder.bindIntText
import com.intellij.ui.dsl.builder.bindItem
import com.intellij.ui.dsl.builder.bindSelected
import com.intellij.ui.dsl.builder.bindText
import com.intellij.ui.dsl.builder.columns
import com.intellij.ui.dsl.builder.COLUMNS_MEDIUM
import com.intellij.ui.dsl.builder.panel
import com.intellij.ui.dsl.builder.toNullableProperty

class SettingsPage : BoundConfigurable("Touch Grass") {
  override fun createPanel(): DialogPanel {
    val options = TouchGrassSettings.getInstance().state
    return panel {
      row("Frame rate:") {
        intTextField(0..MeadowSettings.MAX_FRAME_RATE)
          .bindIntText(options::frameRate)
          .comment("Frames a second, up to ${MeadowSettings.MAX_FRAME_RATE}. 30 is easiest on the battery; 0 is as fast as the display.")
      }
      row("Renderer:") {
        comboBox(MeadowSettings.RENDERERS)
          .bindItem(options::renderer.toNullableProperty())
          .comment("auto uses the GPU when there is one; software always draws on the CPU, with fewer blades.")
      }
      row("Region:") {
        textField()
          .columns(COLUMNS_MEDIUM)
          .bindText(options::region)
          .comment("The region to open, by its short name (for example highveld or iceland). Leave empty to reopen the last one you visited.")
      }
      row("City:") {
        textField()
          .columns(COLUMNS_MEDIUM)
          .bindText(options::city)
          .comment(
            "The city whose real weather the meadow shows when its weather is set to Live weather. Its name is sent to " +
              "Open-Meteo to look up the conditions; nothing else is. You can also type it in the meadow.",
          )
      }
      row {
        checkBox("Show the performance readout")
          .bindSelected(options::showStats)
          .comment("Renderer, frame rate and blade count.")
      }
    }
  }

  override fun apply() {
    super.apply()
    MeadowService.getInstance().settingsChanged()
  }
}

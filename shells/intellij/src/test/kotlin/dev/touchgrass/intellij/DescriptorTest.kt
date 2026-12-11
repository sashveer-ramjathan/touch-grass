// What plugin.xml has to say for the IDE to load the plugin at all. These are rules the compiler and
// the other tests cannot see: version 1.0.1 compiled, passed every test, and then failed with
// NoClassDefFoundError in a 2026.2 IDE because the descriptor did not ask for the embedded browser.

package dev.touchgrass.intellij

import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class DescriptorTest {
  private val descriptor: String =
    (javaClass.getResourceAsStream("/META-INF/plugin.xml") ?: error("plugin.xml is not on the classpath"))
      .use { it.readBytes().decodeToString() }

  @Test
  fun `the plugin asks for the embedded browser it uses`() {
    assertTrue(descriptor.contains("<depends>com.intellij.modules.jcef</depends>"), "plugin.xml does not depend on com.intellij.modules.jcef")
  }

  @Test
  fun `the plugin still asks for the platform`() {
    assertTrue(descriptor.contains("<depends>com.intellij.modules.platform</depends>"))
  }
}

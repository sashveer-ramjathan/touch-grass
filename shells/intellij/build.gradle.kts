// Builds the Touch Grass plugin for JetBrains IDEs: the shared web page (../../web) in a tool window,
// with the same settings, status text and progress file as the VS Code extension.

import org.jetbrains.intellij.platform.gradle.IntelliJPlatformType
import org.jetbrains.kotlin.gradle.dsl.JvmDefaultMode
import org.jetbrains.kotlin.gradle.dsl.KotlinVersion

plugins {
  id("org.jetbrains.kotlin.jvm") version "2.5.0"
  id("org.jetbrains.intellij.platform") version "2.20.1"
}

group = "dev.touchgrass"

// The version is kept in plugin.xml, as the other shells keep theirs in their own manifest. The
// release workflow checks that it equals the one in the root Cargo.toml.
val descriptor = file("src/main/resources/META-INF/plugin.xml")
version = Regex("<version>(.+?)</version>").find(descriptor.readText())?.groupValues?.get(1)
  ?: error("No <version> in $descriptor")

repositories {
  mavenCentral()
  intellijPlatform {
    defaultRepositories()
  }
}

dependencies {
  intellijPlatform {
    // Compiled against the oldest IDE line the plugin says it supports (2025.3, sinceBuild below), so
    // nothing newer than that line has can slip in.
    intellijIdea("2025.3.6.3")
    // The embedded browser, which plugin.xml declares a dependency on.
    bundledPlugin("com.intellij.modules.jcef")
  }
  testImplementation(platform("org.junit:junit-bom:6.1.3"))
  testImplementation("org.junit.jupiter:junit-jupiter")
  testRuntimeOnly("org.junit.platform:junit-platform-launcher")
  // The tests are plain JUnit 5 and use no JUnit 4. It is here because the IDE's jars, which are on
  // the test classpath, hook into the test run and expect to find it (IJPL-159134).
  testRuntimeOnly("junit:junit:4.13.2")
}

kotlin {
  compilerOptions {
    // IDE 2025.3 comes with the Kotlin 2.2 standard library, and that is the one the plugin runs on.
    apiVersion = KotlinVersion.KOTLIN_2_2
    languageVersion = KotlinVersion.KOTLIN_2_2
    // Without this, every class that implements one of the IDE's Kotlin interfaces gets a copy of
    // each method it did not override, calling the interface's. The plugin would then depend on
    // deprecated and experimental methods it never mentions, and break when one of them goes.
    jvmDefault = JvmDefaultMode.NO_COMPATIBILITY
  }
}

intellijPlatform {
  // Indexing the settings page for the settings search would start an IDE during the build.
  buildSearchableOptions = false
  // There are no GUI Designer forms and no Java sources, so there is nothing to instrument.
  instrumentCode = false

  pluginConfiguration {
    ideaVersion {
      // 2025.3.1: the first IDE that knows the embedded browser by the name plugin.xml asks for.
      sinceBuild = "253.29346"
      untilBuild = provider { null }
    }
  }

  pluginVerification {
    ides {
      // The oldest IDE the plugin claims to support, and the newest, to catch anything removed since
      // the one it is compiled against, a dependency the IDE does not have, and a descriptor the
      // Marketplace would refuse. It does not know which plugin can see which classes: it passed a
      // build without the dependency on the embedded browser, which fails in a running 2026.2.
      // DescriptorTest guards that line; only a running IDE proves the rest.
      create(IntelliJPlatformType.IntellijIdea, "2025.3.1")
      create(IntelliJPlatformType.IntellijIdea, "2026.3.1")
    }
  }
}

// The meadow itself: the page in ../../web, with the WebAssembly core that scripts/build-web.sh puts
// in ../../web/pkg. It is copied into the resources at build time, and never kept in git twice.
val web = layout.projectDirectory.dir("../../web")
val copyWeb = tasks.register<Sync>("copyWeb") {
  description = "Copies the shared web bundle (../../web) into the plugin's resources."
  val core = web.file("pkg/grass_wasm_bg.wasm").asFile
  val generated = layout.buildDirectory.dir("generated/web")
  from(web) {
    include("index.html", "style.css", "*.js", "pkg/grass_wasm.js", "pkg/grass_wasm_bg.wasm")
    into("touchgrass/web")
  }
  into(generated)
  doFirst {
    if (!core.isFile) {
      throw GradleException(
        "web/pkg/grass_wasm_bg.wasm is missing. Build it first, from the repo root, with scripts/build-web.sh " +
          "(or scripts/in-docker.sh scripts/build-web.sh where freshly compiled programs may not run).",
      )
    }
  }
  // The plugin serves only the files named in this list (see Bundle.kt): resources cannot be listed
  // at run time, and a fixed list is also what keeps every other path refused.
  doLast {
    val root = generated.get().dir("touchgrass/web").asFile
    val names = root.walkTopDown()
      .filter { it.isFile && it.name != "files.txt" }
      .map { it.relativeTo(root).invariantSeparatorsPath }
      .sorted()
      .toList()
    root.resolve("files.txt").writeText(names.joinToString("\n", postfix = "\n"))
  }
}

sourceSets {
  main {
    resources.srcDir(copyWeb)
  }
}

tasks.test {
  useJUnitPlatform()
}

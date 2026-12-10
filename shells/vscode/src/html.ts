// The page a webview shows. It loads the shared web bundle from the extension's media folder. The
// content security policy allows no inline script and no other origin, except the weather service
// that live weather asks and the service that "Find me" asks.

export interface PageSources {
  /** The webview's own origin, as VS Code gives it (`webview.cspSource`). */
  cspSource: string;
  styleUri: string;
  scriptUri: string;
}

/** The only places the page may reach on the network: Open-Meteo, for live weather (web/sky.js). */
export const WEATHER_HOSTS = ['https://api.open-meteo.com', 'https://geocoding-api.open-meteo.com'];
/** GeoJS, which "Find me" asks for the city the player's IP address suggests (web/sky.js). */
export const LOCATE_HOST = 'https://get.geojs.io';

/** What a webview may load. `wasm-unsafe-eval` is what lets the WebAssembly core be compiled. */
export function contentSecurityPolicy(cspSource: string): string {
  return [
    "default-src 'none'",
    `style-src ${cspSource}`,
    `script-src ${cspSource} 'wasm-unsafe-eval'`,
    `connect-src ${cspSource} ${WEATHER_HOSTS.join(' ')} ${LOCATE_HOST}`,
    `img-src ${cspSource} data:`,
  ].join('; ');
}

export function pageHtml(sources: PageSources): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="${attr(contentSecurityPolicy(sources.cspSource))}" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Touch Grass</title>
    <link rel="stylesheet" href="${attr(sources.styleUri)}" />
  </head>
  <body>
    <div id="meadow"></div>
    <script type="module" src="${attr(sources.scriptUri)}"></script>
  </body>
</html>
`;
}

/** Escapes text for use inside a double-quoted HTML attribute. */
function attr(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

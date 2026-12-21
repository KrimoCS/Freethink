import { defineConfig, loadEnv } from "vite";

function cardOrigin(mode: string) {
  const value = loadEnv(mode, process.cwd(), "VITE_SITE_ORIGIN").VITE_SITE_ORIGIN;
  if (!value) return "";
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.username || url.password)
    throw new Error("Use an HTTPS origin for VITE_SITE_ORIGIN");
  return url.origin;
}

function policy(dev: boolean) {
  return [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    // The bundled PDF and OCR readers use local workers and WebAssembly.
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self'",
    dev ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' blob:" + (dev ? " ws://localhost:* ws://127.0.0.1:*" : ""),
  ].join("; ");
}
function headers(dev: boolean) {
  return {
    "Content-Security-Policy": policy(dev) + "; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(self), payment=()",
  };
}

export default defineConfig(({ mode, command }) => {
  const origin = cardOrigin(mode);
  const production = headers(false);
  return {
    // Only the public card origin above is consumed, on the build side.
    envPrefix: [],
    appType: "mpa",
    server: {
      headers: headers(true),
      fs: {
        // This option replaces Vite's defaults. Retain its sensitive file rules.
        deny: [
          ".env", ".env.*", "*.{crt,pem,key,p12,pfx,cer,der}",
          ".npmrc", ".yarnrc.yml", "**/.git/**",
          "**/server/**", "**/work/**", "**/tests/**",
        ],
      },
    },
    preview: { headers: production },
    plugins: [
      {
        name: "freethink-site",
        transformIndexHtml: {
          order: "pre",
          handler(html) {
            const card = html.replaceAll(
              'content="/semester.jpg"',
              'content="' + origin + '/semester.jpg"',
            );
            // Keep a fallback for static hosts without configurable response headers.
            if (command !== "build") return card;
            return card.replace(
              '<meta charset="UTF-8" />',
              `$&\n    <meta http-equiv="Content-Security-Policy" content="${policy(false)}" />\n    <meta name="referrer" content="no-referrer" />`,
            );
          },
        },
        generateBundle() {
          const lines = Object.entries(production).map(
            ([name, value]) => `  ${name}: ${value}`,
          );
          this.emitFile({
            type: "asset",
            fileName: "_headers",
            source: ["/*", ...lines, ""].join("\n"),
          });
        },
      },
    ],
  };
});

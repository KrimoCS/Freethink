import { defineConfig, loadEnv } from "vite";

// Use an absolute card URL on public deployments, with no fixed hosting identity.
export default defineConfig(({ mode }) => {
  const value = loadEnv(
    mode,
    process.cwd(),
    "VITE_SITE_ORIGIN",
  ).VITE_SITE_ORIGIN;
  if (!value) return {};
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("Use an HTTPS origin for VITE_SITE_ORIGIN");
  return {
    plugins: [
      {
        name: "freethink-card",
        transformIndexHtml(html: string) {
          return html.replaceAll(
            'content="/semester.jpg"',
            'content="' + url.origin + '/semester.jpg"',
          );
        },
      },
    ],
  };
});

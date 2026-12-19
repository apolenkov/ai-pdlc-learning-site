import { defineConfig, type Plugin } from "vite";

/**
 * The built page may load only its own files and may not open any connection, which enforces
 * the spec's "no transmission" rule in the browser. The dev server stays without it: HMR needs
 * a WebSocket and injected styles.
 */
export const contentSecurityPolicy = [
  "default-src 'self'",
  "connect-src 'none'",
  "img-src 'self' data:",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
].join("; ");

function contentSecurityPolicyMeta(): Plugin {
  return {
    name: "content-security-policy-meta",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: contentSecurityPolicy },
        injectTo: "head-prepend",
      },
    ],
  };
}

export default defineConfig({
  base: "./",
  // The modulepreload polyfill calls fetch(); the page has one entry chunk and does not need it.
  build: { modulePreload: { polyfill: false } },
  plugins: [contentSecurityPolicyMeta()],
});

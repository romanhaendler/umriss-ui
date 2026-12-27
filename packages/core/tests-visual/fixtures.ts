/* A fixture page of this folder's `fixtures/`, built in memory and served to the page. */

import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { build } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const ORIGIN = "http://fixture.test";

/** Builds `fixtures/<name>.html` once and returns how a test opens it. */
export async function fixture(name: string) {
  const files = new Map<string, string | Uint8Array>();
  const built = await build({
    configFile: here("../vite.demo.config.ts"),
    root: here("fixtures"),
    publicDir: false,
    logLevel: "error",
    build: { write: false, rollupOptions: { input: here(`fixtures/${name}.html`) } },
  });
  for (const file of (built as { output: { fileName: string; code?: string; source?: string | Uint8Array }[] }).output) {
    files.set(`/${file.fileName}`, file.code ?? file.source!);
  }
  return async (page: Page, query = "") => {
    await page.route(`${ORIGIN}/**`, (route) => {
      const path = new URL(route.request().url()).pathname;
      const type = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "text/html";
      const body = files.get(path);
      return body === undefined ? route.fulfill({ status: 404 }) : route.fulfill({ contentType: type, body: Buffer.from(body) });
    });
    await page.goto(`${ORIGIN}/${name}.html${query}`);
  };
}

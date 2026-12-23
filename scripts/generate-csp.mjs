import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

const root = new URL("../out/", import.meta.url);
const output = new URL("../deployment/csp.generated.conf", import.meta.url);

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? files(path) : [path];
    }),
  );
  return nested.flat();
}

const htmlFiles = (await files(root.pathname)).filter((file) =>
  file.endsWith(".html"),
);
const keycloakOrigin = new URL(
  process.env.NEXT_PUBLIC_KEYCLOAK_URL ?? "https://auth.study247live.com",
).origin;
const apiOrigin = new URL(
  process.env.NEXT_PUBLIC_API_URL ?? "https://api.study247live.com",
).origin;
const matcherUrl = new URL(
  process.env.NEXT_PUBLIC_MATCHER_URL ?? "https://api-me.study247live.com",
);
const matcherOrigin = matcherUrl.origin;
matcherUrl.protocol = matcherUrl.protocol === "https:" ? "wss:" : "ws:";
const matcherWebSocketOrigin = matcherUrl.origin;
const livekitOrigin = new URL(
  process.env.NEXT_PUBLIC_LIVEKIT_URL ?? "wss://live.study247live.com",
).origin;
const hashes = new Set();
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  for (const match of html.matchAll(
    /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    const content = match[1] ?? "";
    if (content)
      hashes.add(
        `'sha256-${createHash("sha256").update(content).digest("base64")}'`,
      );
  }
}

const scriptSource = ["'self'", ...[...hashes].sort()].join(" ");
const policy = [
  "default-src 'self'",
  `script-src ${scriptSource}`,
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${keycloakOrigin} ${apiOrigin} ${matcherOrigin} ${matcherWebSocketOrigin} ${livekitOrigin}`,
  "media-src 'self' blob:",
  `frame-src 'self' ${keycloakOrigin}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  `form-action 'self' ${keycloakOrigin}`,
  "object-src 'none'",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

await writeFile(
  output,
  `# Generated from ${htmlFiles.length} exported HTML files; do not hand-edit.\n# Inline scripts: ${hashes.size}\n@normalCsp not path /silent-check-sso.html /silent-check-sso/\nheader @normalCsp Content-Security-Policy "${policy}"\n`,
);
console.log(
  `Generated CSP with ${hashes.size} reviewed inline-script hashes from ${relative(process.cwd(), root.pathname)}`,
);

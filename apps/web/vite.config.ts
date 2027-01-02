import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  envDir: fileURLToPath(new URL("../..", import.meta.url)),
  plugins: [react(), versionThemeScript(), reportWebSizes()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined;
          }

          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/react-router-dom")) {
            return "react-vendor";
          }


          if (id.includes("node_modules/recharts") || id.includes("node_modules/d3-")) {
            return "charts";
          }

          if (id.includes("node_modules/lucide-react") || id.includes("node_modules/lucide")) {
            return "icons";
          }

          return undefined;
        }
      }
    }
  }
});

// Keep the classic script parser-blocking and the public copy available to older HTML.
function versionThemeScript(): Plugin {
  const path = fileURLToPath(new URL("./public/theme-init.js", import.meta.url));
  let fileName: string;
  return {
    name: "version-theme-script",
    apply: "build",
    buildStart() {
      this.addWatchFile(path);
      const source = readFileSync(path);
      const hash = createHash("sha256").update(source).digest("hex").slice(0, 20);
      fileName = `assets/theme-init-${hash}.js`;
      this.emitFile({ type: "asset", fileName, source });
    },
    transformIndexHtml(html) {
      const script = /<script src="([^"]*\/)theme-init\.js"><\/script>/g;
      if (html.match(script)?.length !== 1) throw new Error("Expected one blocking theme script in index.html.");
      return html.replace(script, `<script src="$1${fileName}"></script>`);
    }
  };
}

// Count each emitted file once per route, including shared static imports.
function reportWebSizes(): Plugin {
  return {
    name: "report-web-sizes",
    apply: "build",
    enforce: "post",
    writeBundle(_, bundle) {
      const chunks = Object.values(bundle).filter(file => file.type === "chunk");
      const entry = chunks.find(chunk => chunk.isEntry);
      const transactions = chunks.find(chunk => chunk.facadeModuleId?.endsWith("/TransactionsPage.tsx"));
      const charts = chunks.find(chunk => chunk.facadeModuleId?.endsWith("/DashboardCharts.ts"));
      if (!entry || !transactions || !charts) {
        this.warn("Cannot measure all route sizes. Check the web entry and lazy imports.");
        return;
      }

      const sizes = new Map(chunks.map(chunk => [chunk.fileName, gzipSync(chunk.code).length]));
      const report = (label: string, bytes: number, target: number) => {
        const message = `${label}: ${(bytes / 1000).toFixed(2)} kB (target < ${target} kB)`;
        if (bytes >= target * 1000) this.warn(message);
        else console.log(message);
      };
      report("Entry JS", Buffer.byteLength(entry.code), 400);
      for (const [label, extra, target] of [
        ["Login", null, 250], ["Transactions", transactions, 250], ["Dashboard", charts, 370]
      ] as const) {
        const files = new Set([entry.fileName]);
        if (extra) files.add(extra.fileName);
        for (const name of files) {
          const file = bundle[name];
          if (file?.type === "chunk") file.imports.forEach(dep => files.add(dep));
        }
        report(`${label} Vite JS gzip`, [...files].reduce((sum, name) => sum + (sizes.get(name) ?? 0), 0), target);
        if (extra !== charts && chunks.some(chunk => files.has(chunk.fileName) && chunk.name === "charts")) {
          this.warn(`${label} now loads the chart library.`);
        }
        if (!extra) {
          const css = new Set([...files].flatMap(name => {
            const file = bundle[name];
            return file?.type === "chunk" ? [...file.viteMetadata?.importedCss ?? []] : [];
          }));
          let bytes = 0;
          for (const name of css) {
            const file = bundle[name];
            if (file?.type === "asset") bytes += gzipSync(file.source).length;
          }
          report("Initial CSS gzip", bytes, 30);
        }
      }
      for (const file of Object.values(bundle)) {
        if (file.type === "asset" && file.fileName.includes("/login-tree-")) {
          report(file.fileName, Buffer.byteLength(file.source), 150);
        }
      }
    }
  };
}

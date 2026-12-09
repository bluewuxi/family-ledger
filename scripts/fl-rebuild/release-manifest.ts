import { readFile, readdir, lstat, realpath } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import { build } from "esbuild";
import ts from "typescript";
import { sha256, type Manifest } from "../deployment-policy";

/** Protect local executable imports as well as the maintained delivery source trees. */
export async function collectDeliveryManifest(root = process.cwd()): Promise<Manifest> {
  root = await realpath(root);
  const entryPoints = ["scripts/deploy-fl-test-ci.ts", "scripts/deploy-fl-prod-ci.ts"];
  const files = new Set<string>([...entryPoints, "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"]);
  const graph = await build({ absWorkingDir: root, entryPoints, outdir: resolve(root, ".local/delivery-manifest"), bundle: true, packages: "external", platform: "node", format: "cjs", write: false, metafile: true, logLevel: "silent" });
  const imports = new Set<string>();
  for (const input of Object.keys(graph.metafile!.inputs)) {
    const path = relative(root, resolve(root, input)).split(sep).join("/");
    if (!path || path.startsWith("../") || path.includes("/node_modules/") || path.startsWith(".local/")) throw new Error("Delivery imports must remain reviewed repository source.");
    files.add(path);
    imports.add(path);
  }
  async function tree(path: string): Promise<void> {
    for (const entry of await readdir(resolve(root, path), { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error("Linked delivery source is forbidden.");
      const child = `${path}/${entry.name}`;
      if (entry.isDirectory()) await tree(child);
      else if (/\.(ts|yml|yaml)$/.test(entry.name)) files.add(child);
    }
  }
  for (const path of ["scripts/fl-rebuild", ".github/workflows", ".github/actions/validate"]) await tree(path);
  for (const path of await readdir(root)) if (/^tsconfig.*\.json$/.test(path) || path === ".npmrc") files.add(path);
  const manifest: Manifest = {};
  for (const path of [...files].sort()) {
    const actualPath = relative(root, await realpath(resolve(root, path)));
    if (actualPath === ".." || actualPath.startsWith(`..${sep}`)) throw new Error("Delivery source cannot escape the repository.");
    const stat = await lstat(resolve(root, path));
    if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) throw new Error("Delivery manifest requires ordinary source files.");
    const bytes = await readFile(resolve(root, path));
    if (/\.[cm]?tsx?$/.test(path) && imports.has(path)) {
      const source = ts.createSourceFile(path, bytes.toString("utf8"), ts.ScriptTarget.Latest, true);
      const visit = (node: ts.Node): void => {
        if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === "require") && (node.arguments.length !== 1 || !ts.isStringLiteralLike(node.arguments[0]))) throw new Error("Delivery imports must be statically enumerable.");
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    manifest[path] = sha256(bytes);
  }
  return manifest;
}

import { execFileSync } from "node:child_process";

/** Rust host triple, e.g. x86_64-pc-windows-msvc. Falls back for machines without rustc. */
export function targetTriple() {
  try {
    const out = execFileSync("rustc", ["-vV"], { encoding: "utf-8" });
    const host = out.match(/^host: (\S+)$/m)?.[1];
    if (host) return host;
  } catch {
    /* rustc not installed: derive from Node below */
  }
  const arch = { x64: "x86_64", arm64: "aarch64" }[process.arch];
  const platform = {
    win32: "pc-windows-msvc",
    darwin: "apple-darwin",
    linux: "unknown-linux-gnu",
  }[process.platform];
  if (!arch || !platform) {
    throw new Error(`Unsupported platform ${process.platform}/${process.arch}`);
  }
  return `${arch}-${platform}`;
}

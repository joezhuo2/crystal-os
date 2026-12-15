import { spawn } from "node:child_process";
import { PlaidError } from "./errors";

export interface Cipher {
  encrypt(plain: string): Promise<string>;
  decrypt(sealed: string): Promise<string>;
}

const LOAD = "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $in=[Console]::In.ReadToEnd().Trim();";
const PROTECT = `${LOAD} [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($in),$null,'CurrentUser'))`;
const UNPROTECT = `${LOAD} [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($in),$null,'CurrentUser'))`;

function dpapi(script: string, input: string): Promise<string> {
  if (process.platform !== "win32") return Promise.reject(new PlaidError("Bank connections need Windows, which encrypts their access tokens", 501));
  return new Promise((resolve, reject) => {
    const fail = () => reject(new PlaidError("Windows could not encrypt or decrypt the bank access token", 500));
    const child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
    let out = "";
    child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString("utf-8")));
    child.on("error", fail);
    child.on("close", (code) => (code === 0 && out.trim() ? resolve(out.trim()) : fail()));
    child.stdin.on("error", () => undefined);
    child.stdin.end(input);
  });
}

export const windowsCipher: Cipher = {
  encrypt: (plain) => dpapi(PROTECT, plain),
  decrypt: (sealed) => dpapi(UNPROTECT, sealed),
};

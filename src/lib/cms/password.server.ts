import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { AdminError } from "@/lib/media/config.server";

const N = 2 ** 16;
const derive = (password: string, salt: Buffer, n: number) =>
  new Promise<Buffer>((done, fail) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      32,
      { N: n, r: 8, p: 1, maxmem: 256 * n * 8 },
      (e, k) => (e ? fail(e) : done(k)),
    ),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${salt.toString("base64url")}$${(await derive(password, salt, N)).toString("base64url")}`;
}

/** Takes the same time whether or not the account exists. */
export async function passwordMatches(password: string, stored: string | null) {
  const [, n, salt, key] = (stored ?? `scrypt$${N}$${"A".repeat(22)}$${"A".repeat(43)}`).split("$");
  const expected = Buffer.from(key ?? "", "base64url");
  const actual = await derive(password, Buffer.from(salt ?? "", "base64url"), Number(n));
  return expected.length === actual.length && timingSafeEqual(expected, actual) && stored !== null;
}

const COMMON = /^(password|admin|adhira|welcome|qwerty|letmein|123456)/i;
export function checkNewPassword(password: string, email: string) {
  if (password.length < 12) throw new AdminError("Use at least 12 characters.");
  if (password.length > 200) throw new AdminError("Use fewer than 200 characters.");
  if (
    COMMON.test(password) ||
    new Set(password).size < 6 ||
    password.toLowerCase().includes(email.split("@")[0]!.toLowerCase())
  )
    throw new AdminError("That password is too easy to guess. Try a few unrelated words.");
}

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

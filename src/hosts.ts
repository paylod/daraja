/**
 * Daraja API host selection.
 *
 * Every Daraja product is reached under one of two base hosts, selected purely by
 * environment. Sandbox and production are NOT interchangeable — they use separate
 * credentials and separate shortcodes.
 */

/** Which Daraja environment to talk to. */
export type Environment = "sandbox" | "production";

const HOSTS: Readonly<Record<Environment, string>> = Object.freeze({
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
});

/** Base URL for the given environment (no trailing slash). */
export function darajaHost(env: Environment): string {
  return HOSTS[env];
}

/** Join the base host for `env` with an API `path` (leading slash optional). */
export function darajaUrl(env: Environment, path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${darajaHost(env)}${suffix}`;
}

/** Narrowing guard for values crossing the boundary as `unknown`. */
export function isEnvironment(value: unknown): value is Environment {
  return value === "sandbox" || value === "production";
}

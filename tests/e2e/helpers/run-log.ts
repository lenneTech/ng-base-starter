/**
 * The log of an E2E run: the configuration banner and the progress lines a reader of the CI log follows
 * (`docs/e2e-auth.md`, "Read the configuration banner in the output").
 *
 * `no-console` allows only `console.warn` and `console.error` in this project, so that debug output never ships. A
 * run's own log is no such leftover: it is the one place that may write to the console at info level, and everything
 * else in the specs stays under the rule. Playwright keeps the output per test, as it keeps `console.info` anywhere.
 */
export function runLog(line: string): void {
  // oxlint-disable-next-line no-console -- the E2E run log is meant to be read; see the comment above
  console.info(line);
}

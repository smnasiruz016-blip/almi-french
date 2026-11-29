/** RR-423 · the whole-test payload marker, without the content file (so scoring and the routes do not load 1.8 MB of JSON). */
export const TEST_FORMAT = "almifrench-test-v1" as const;
/** topicTag of every RR-423 test row: keeps it out of the random practice pools (src/lib/french/session.ts) */
export const TEST_TOPIC = "rr423-test";

export function isFrTest(payload: unknown): payload is import("./content").TestPayload {
  return !!payload && typeof payload === "object" && (payload as { format?: unknown }).format === TEST_FORMAT;
}

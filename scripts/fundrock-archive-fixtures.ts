import { createHash } from "node:crypto";
import type { SourceArchiveStore, SourceBodyReference } from "../apps/jobs/src/storage/marketDataSourceArchiveStorage";

/** Synthetic storage only; no SDK clients, credentials, files, or external requests. */
export function memorySourceArchive() {
  const bodies = new Map<string, Uint8Array>();
  const observations = new Map<string, Record<string, unknown>>();
  const events: string[] = [];
  const store: SourceArchiveStore = {
    async ensureBody(input) {
      const contentSha256 = createHash("sha256").update(input.body).digest("hex");
      const objectKey = `fixture/bodies/${contentSha256}.body.gz`;
      bodies.set(objectKey, input.body);
      events.push("body");
      return { ...input, objectKey, contentSha256 };
    },
    async writeObservation(input) {
      observations.set(input.diagnosticId, input.data);
      events.push("observation");
      return `fixture/observations/${input.diagnosticId}.json`;
    },
    async renewBodyRetention(_reference: SourceBodyReference) { events.push("renew"); }
  };
  return { store, bodies, observations, events };
}

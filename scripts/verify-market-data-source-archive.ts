import assert from "node:assert/strict";
import { FundRockPieUnitPriceProvider } from "../apps/jobs/src/providers/FundRockPieUnitPriceProvider";
import { memorySourceArchive } from "./fundrock-archive-fixtures";
import { gunzipSync } from "node:zlib";
import { CopyObjectCommand, HeadObjectCommand, PutObjectCommand, createSourceArchiveStore, type SourceArchiveTransport } from "../apps/jobs/src/storage/marketDataSourceArchiveStorage";

async function main() {
  assert.throws(() => createSourceArchiveStore({ bucketName: "", environment: "test" }), /configuration/);
  const archive = memorySourceArchive();
  let fetches = 0;
  const html = `<table><tr><td>Foundation Series Nasdaq-100 Fund</td><td>11/25/26</td><td>1.3264</td><td>1.3</td><td>1.3</td><td>$63</td></tr><tr><td>Foundation Series US 500 Fund</td><td>11/24/26</td><td>2.1585</td><td>2.1</td><td>2.1</td><td>$347</td></tr></table>`;
  const provider = new FundRockPieUnitPriceProvider({ archive: archive.store, fetchFn: async () => {
    fetches++; return { ok: true, status: 200, text: async () => html };
  }});
  const input = { fetchedAt: "2026-11-27T06:00:00Z", instruments: [
    { instrumentId: "nasdaq", sourceSymbol: "FS_NASDAQ_100", providerInstrumentName: "Foundation Series Nasdaq-100 Fund", currency: "NZD" as const },
    { instrumentId: "us500", sourceSymbol: "FS_US_500", providerInstrumentName: "Foundation Series US 500 Fund", currency: "NZD" as const }
  ] };
  const result = await provider.fetchLatestPrices(input);
  assert.equal(fetches, 1);
  assert.equal(archive.bodies.size, 1, "Raw document must be archived before parsing");
  assert.equal(archive.observations.size, 1);
  assert.deepEqual(result.prices.map(row => row.priceDate), ["2026-11-25", "2026-11-24"]);
  await result.sourceObservation?.complete([{ instrumentId: "nasdaq", status: "inserted" }, { instrumentId: "us500", status: "existing_or_corrected" }]);
  assert.equal([...archive.observations.values()][0].persistence, "succeeded");
  await provider.fetchLatestPrices(input);
  assert.equal(archive.bodies.size, 1);
  assert.equal(archive.observations.size, 2, "Repeated content still needs distinct check observations");
  await provider.fetchLatestPrices({ ...input, instruments: [] });
  assert.equal(fetches, 2, "No enabled funds means no document request");
  const changed = new FundRockPieUnitPriceProvider({ archive: archive.store, fetchFn: async () => ({ ok: true, status: 200, text: async () => `${html}<!-- unrelated content -->` }) });
  await changed.fetchLatestPrices(input);
  assert.equal(archive.bodies.size, 2, "Exact raw changes must remain replayable even if NAVs do not change");
  const partialArchive = memorySourceArchive();
  const partial = await new FundRockPieUnitPriceProvider({ archive: partialArchive.store,
    fetchFn: async () => ({ ok: true, status: 200, text: async () => html.replace("Foundation Series Nasdaq-100 Fund", "Missing") }) }).fetchLatestPrices(input);
  assert.deepEqual(partial.prices.map(row => row.sourceSymbol), ["FS_US_500"]);
  await partial.sourceObservation?.complete([{ instrumentId: "us500", status: "inserted" }]);
  assert.equal([...partialArchive.observations.values()][0].persistence, "partial_or_failed");
  const failedArchive = memorySourceArchive();
  await assert.rejects(new FundRockPieUnitPriceProvider({ archive: failedArchive.store,
    fetchFn: async () => ({ ok: false, status: 503, text: async () => "maintenance & original body" }) }).fetchLatestPrices(input), /503.*diagnostic/);
  assert.equal(failedArchive.bodies.size, 1);
  assert.equal([...failedArchive.observations.values()][0].acquisition, "http_failed");
  const transportArchive = memorySourceArchive();
  await assert.rejects(new FundRockPieUnitPriceProvider({ archive: transportArchive.store, fetchFn: async () => { throw new Error("network"); } }).fetchLatestPrices(input), /transport.*diagnostic/);
  assert.equal(transportArchive.bodies.size, 0);
  assert.equal([...transportArchive.observations.values()][0].bodyKey, null);
  const unavailable = memorySourceArchive();
  unavailable.store.ensureBody = async () => { throw new Error("storage unavailable"); };
  await assert.rejects(new FundRockPieUnitPriceProvider({ archive: unavailable.store, fetchFn: async () => ({ ok: true, status: 200, text: async () => html }) }).fetchLatestPrices(input), /archive.*diagnostic/);

  // Real S3 command construction runs against an injected in-memory transport only.
  let clock = "2026-11-27T23:59:59Z";
  const objects = new Map<string, { bytes: Buffer; metadata: unknown; modifiedAt: string }>();
  let failPut409 = false, deleteBeforeHead = false, disappearDuringCopy = false;
  const httpError = (httpStatusCode: number) => Object.assign(new Error("Synthetic storage error"), { $metadata: { httpStatusCode } });
  const transport: SourceArchiveTransport = {
    async send(command, options) {
      options.abortSignal.throwIfAborted();
      const key = command.input.Key!;
      // Without ListBucket, AWS returns 403 (not 404) for an absent key.
      if (command instanceof HeadObjectCommand) {
        if (deleteBeforeHead) { objects.delete(key); deleteBeforeHead = false; }
        if (!objects.has(key)) throw httpError(403); return {};
      }
      if (command instanceof PutObjectCommand) {
        if (failPut409) { failPut409 = false; throw httpError(409); }
        if (command.input.IfNoneMatch === "*" && objects.has(key)) throw httpError(412);
        assert.equal(command.input.ServerSideEncryption, "AES256");
        const bytes = typeof command.input.Body === "string" ? Buffer.from(command.input.Body) : Buffer.from(command.input.Body as Uint8Array);
        objects.set(key, { bytes, metadata: command.input.Metadata, modifiedAt: clock }); return {};
      }
      assert(command instanceof CopyObjectCommand);
      if (disappearDuringCopy) { disappearDuringCopy = false; objects.delete(key); throw httpError(403); }
      if (!objects.has(key)) throw httpError(404);
      assert.equal(command.input.MetadataDirective, "REPLACE");
      assert.equal(command.input.ServerSideEncryption, "AES256");
      objects.set(key, { ...objects.get(key)!, metadata: command.input.Metadata, modifiedAt: clock }); return {};
    }
  };
  const store = createSourceArchiveStore({ bucketName: "fixture-bucket", environment: "test", now: () => new Date(clock), transport });
  const signal = AbortSignal.timeout(1000);
  const original = Buffer.from(" <html>原文 &nbsp; \n unchanged</html> ");
  const bodyInput = { endpoint: "https://example.invalid/document", body: original, contentType: "text/html; charset=utf-8" };
  const refs = await Promise.all([store.ensureBody(bodyInput, signal), store.ensureBody(bodyInput, signal)]);
  assert.equal(refs[0].objectKey, refs[1].objectKey);
  assert.equal(objects.size, 1);
  assert.deepEqual(gunzipSync(objects.get(refs[0].objectKey)!.bytes), original);
  clock = "2026-11-28T00:00:01Z";
  const observationKey = await store.writeObservation({ diagnosticId: "fixture-check", fetchedAt: input.fetchedAt, endpoint: bodyInput.endpoint, data: { bodyKey: refs[0].objectKey } }, signal);
  await store.renewBodyRetention(refs[0], signal);
  assert.equal(objects.get(refs[0].objectKey)!.modifiedAt, objects.get(observationKey)!.modifiedAt, "Body expiration must cover its UTC-rollover observation");
  clock = "2027-03-15T01:00:00Z";
  await store.renewBodyRetention(refs[0], signal);
  assert.equal(objects.get(refs[0].objectKey)!.modifiedAt, clock);
  objects.delete(refs[0].objectKey);
  await store.renewBodyRetention(refs[0], signal);
  assert.deepEqual(gunzipSync(objects.get(refs[0].objectKey)!.bytes), original, "Expiry race recreates the exact fetched source");
  failPut409 = true;
  await store.ensureBody({ ...bodyInput, body: Buffer.from("a new 409-racing source") }, signal);
  deleteBeforeHead = true;
  await store.ensureBody(bodyInput, signal);
  assert.deepEqual(gunzipSync(objects.get(refs[0].objectKey)!.bytes), original);
  disappearDuringCopy = true;
  await store.renewBodyRetention(refs[0], signal);
  assert.deepEqual(gunzipSync(objects.get(refs[0].objectKey)!.bytes), original);
  await assert.rejects(store.ensureBody(bodyInput, AbortSignal.abort()));
  console.log("Source archive fixture verification: success");
}
main().catch(error => { console.error(error); process.exitCode = 1; });

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { SSMClient } from "@aws-sdk/client-ssm";
import iconv from "iconv-lite";
import {
  bankDate,
  boundSpendingPreviewDetails,
  decodeBankCsv,
  parseBankCsv,
  CSV_MAX_BYTES,
} from "../apps/api/src/services/spendingCsvParser";
import {
  normalizeAccount,
  normalizeQuery,
  normalizeRow,
} from "../apps/api/src/services/spendingValidation";
import {
  validatePdfBytes,
  validateAttachmentKey,
  finishStatementUpload,
  attachmentDependencies,
} from "../apps/api/src/services/spendingAttachmentService";
import {
  previewCsv,
  commitCsv,
  importDependencies,
} from "../apps/api/src/services/spendingImportService";
import { spendingRoute } from "../apps/api/src/routes/spendingRoutes";
import type {
  SpendingAccount,
  SpendingFormat,
  AccountStatement,
  AuthenticatedUser,
  SpendingPreview,
} from "@family-ledger/shared";
import type { APIGatewayProxyEventV2 } from "aws-lambda";

// Synthetic examples only: no personal source files or bank identifiers.
export const fixtures: Record<SpendingFormat, string> = {
  ccb_debit:
    "开户网点：测试\r\n账　　号：********1234\r\n记账日,交易日期,交易时间,支出,收入,账户余额,币种,摘要,对方账号,对方户名,交易地点\r\n20260924,20260923,08:06:45,,10.25,100,人民币,利息存入,,,\r\n20260924,20260924,09:00:00,15,,85,人民币,转账支取,****9876,测试账户,测试银行\r\n20260925,20260925,08:00:00,,1000,1085,人民币,理财产品赎回,,测试,地点,extra,additional\r\n",
  ccb_credit:
    ",,,,,,\r\n中国建设银行,,,,,,\r\n 交易日, 入账日, 信用卡卡号, 类型, 入账币种, 入账金额,交易描述\r\n20260924,20260925,'********1234,消费    ,人民币,23.10,\"测试商店, 分店\"\r\n,,,,,,\r\n20260925,20260925,'********1234,存入,人民币,-23.10,手机银行 转账还款\r\n20260926,20260926,'********1234,退货,人民币,-2.10,退款\r\n",
  bnz: 'Date,Amount,Payee,Particulars,Code,Reference,Tran Type,This Party Account,Other Party Account,Serial,Transaction Code,Batch Number,Originating Bank/Branch,Processed Date\r\n01/02/26,-12.30,"Sample, Store",,,ref1,POS,**1234,---,,00,1000,00-0000,02/02/26\r\n25/09/26,100,Employer,,IPAYROLL,ref2,DC,**1234,---,,00,1001,00-0000,25/09/26\r\n25/09/26,500,Example,,Transfer,ref3,BP,**1234,---,,00,1002,00-0000,25/09/26\r\n',
};
export const account = (format: SpendingFormat): SpendingAccount => ({
  id: "00000000-0000-4000-8000-000000000001",
  name: "Example",
  source_format: format,
  default_currency: format === "bnz" ? "NZD" : "CNY",
  identity_suffix: "1234",
  is_active: true,
});
async function main() {
  for (const format of Object.keys(fixtures) as SpendingFormat[]) {
    for (const encoding of ["utf8", "gb18030", "utf16-le", "utf16-be"])
      for (const bom of [false, true]) {
        const bytes = iconv.encode(fixtures[format], encoding, { addBOM: bom });
        const r = parseBankCsv(bytes, account(format));
        assert.equal(r.rows.length, 3, `${format}/${encoding}/${bom}`);
        assert.equal(r.errors.length, 0);
        assert.equal(
          r.rows[0].transaction_date,
          format === "bnz"
            ? "2026-02-01"
            : format === "ccb_debit"
              ? "2026-09-23"
              : "2026-09-24",
        );
      }
  }
  // Covers: SPEND-DATE-001
  assert.equal(bankDate("29/02/00", "bnz"), "2000-02-29");
  assert.equal(bankDate("01/02/26", "bnz"), "2026-02-01");
  assert.equal(bankDate("31/12/99", "bnz"), "2099-12-31");
  assert.equal(bankDate("20240229", "ccb_debit"), "2024-02-29");
  for (const raw of ["29/02/25", "13/25/26", "20260924"])
    assert.throws(() => bankDate(raw, "bnz"));
  assert.throws(() => bankDate("20260229", "ccb_credit"));
  // Covers: SPEND-AMOUNT-001
  const debit = parseBankCsv(
    Buffer.from(fixtures.ccb_debit),
    account("ccb_debit"),
  );
  assert.equal(debit.rows[0].amount, "10.25");
  assert.equal(debit.rows[0].classification, "income");
  assert.equal(debit.rows[1].amount, "-15");
  assert.equal(debit.rows[1].classification, "review");
  assert.equal(debit.rows[1].description, "转账支取 · 测试银行");
  assert.equal(debit.rows[1].counterparty_name, "测试账户");
  for (const [summary, tag] of [["一户通", null], ["补款转入", null], ["信用卡卡号还款", "还款"], ["售汇", "购汇"], ["一户通 信用卡卡号还款", "还款"]] as const) {
    const special = parseBankCsv(Buffer.from(fixtures.ccb_debit.replace("转账支取", summary)), account("ccb_debit")).rows[1];
    assert.equal(special.classification, "excluded", summary);
    assert.equal(special.tag, tag, summary);
  }
  const locationRule = parseBankCsv(Buffer.from(fixtures.ccb_debit.replace("测试银行", "售汇")), account("ccb_debit")).rows[1];
  assert.equal(locationRule.tag, "购汇");
  const nameOnly = parseBankCsv(Buffer.from(fixtures.ccb_debit.replace("测试账户", "售汇")), account("ccb_debit")).rows[1];
  assert.equal(nameOnly.tag, null);
  for (const label of ["CCB Rebate", "ccb promotional REBATE", "Rebate from CCB"]) {
    const cashback = parseBankCsv(Buffer.from(fixtures.ccb_credit.replace("手机银行 转账还款", label)), account("ccb_credit")).rows[1];
    assert.equal(cashback.classification, "refund");
    assert.equal(cashback.counterparty_name, null);
  }
  for (const label of ["CCB", "Rebate"]) {
    const notCashback = parseBankCsv(Buffer.from(fixtures.ccb_credit.replace("手机银行 转账还款", label)), account("ccb_credit")).rows[1];
    assert.equal(notCashback.classification, "review");
  }
  assert.equal(debit.rows[2].classification, "excluded");
  assert.equal(debit.warnings.length, 1);
  assert.deepEqual(debit.warningDetails, [{ warningIndex: 0, detail: { reason: "extraFields", row: debit.rows[2].row_number } }]);
  assert.deepEqual(debit.rows[2].source_metadata.extra_fields, [
    "extra",
    "additional",
  ]);
  const credit = parseBankCsv(
    iconv.encode(fixtures.ccb_credit, "gb18030"),
    account("ccb_credit"),
  );
  assert.equal(credit.rows[0].amount, "-23.1");
  assert.equal(credit.rows[0].classification, "spending");
  assert.equal(credit.rows[1].classification, "excluded");
  assert.equal(credit.rows[2].classification, "refund");
  for (const description of ["ShamianaManaw/Manawa Bay,Aukland AirpoNZ", "Store, Branch, Auckland,"]) {
    const unquoted = parseBankCsv(Buffer.from(fixtures.ccb_credit.replace('"测试商店, 分店"', description)), account("ccb_credit"));
    const quoted = parseBankCsv(Buffer.from(fixtures.ccb_credit.replace('"测试商店, 分店"', `"${description}"`)), account("ccb_credit"));
    assert.equal(unquoted.errors.length, 0);
    assert.equal(unquoted.rows[0].description, description);
    assert.equal(unquoted.rows[0].source_metadata["交易描述"], description);
    assert.equal(unquoted.rows[0].fingerprint, quoted.rows[0].fingerprint);
    assert.equal(unquoted.rows[0].amount, "-23.1");
  }
  const shortCredit = parseBankCsv(Buffer.from(fixtures.ccb_credit.replace(',"测试商店, 分店"', '')), account("ccb_credit"));
  assert.equal(shortCredit.errors.length, 1);
  assert.equal(shortCredit.errors[0].message, "列数与银行格式不符。");
  assert.deepEqual(shortCredit.errors[0].detail, { reason: "wrongColumns" });
  // The quoted CRLF moves record 6 to physical line 7. The blank record still counts.
  const shortSecond = fixtures.ccb_credit.replace(",手机银行 转账还款", "");
  const multiline = shortSecond.replace('"测试商店, 分店"', '"测试商店,\r\n分店"');
  for (const [csv, description] of [
    [shortSecond, "测试商店, 分店"],
    [multiline, "测试商店,\r\n分店"],
  ]) {
    const preview = parseBankCsv(Buffer.from(csv), account("ccb_credit"));
    assert.deepEqual(preview.rows.map((row) => row.row_number), [4, 7]);
    assert.equal(preview.rows[0].description, description);
    assert.equal(preview.errors.length, 1);
    assert.equal(preview.errors[0].row_number, 6);
    assert.deepEqual(preview.errors[0].detail, { reason: "wrongColumns" });
  }
  const invalidBankDate = parseBankCsv(Buffer.from(fixtures.bnz.replace("01/02/26", "31/02/26")), account("bnz"));
  assert.deepEqual(invalidBankDate.errors[0].detail, { reason: "invalidBnzDate" });
  const maximumPreview = 4 * 1024 * 1024;
  const previewEnvelope: SpendingPreview = {
    encoding: "utf-8",
    parser_version: "fixture",
    rows: [],
    warnings: [""],
    errors: [],
  };
  previewEnvelope.warnings[0] = "x".repeat(maximumPreview - Buffer.byteLength(JSON.stringify(previewEnvelope)));
  const enriched = { ...previewEnvelope, warningDetails: [{ warningIndex: 0, detail: { reason: "bnzCurrency", currency: "NZD" } }] } satisfies SpendingPreview;
  assert.deepEqual(boundSpendingPreviewDetails(enriched), previewEnvelope);
  for (const prefix of ["*", "  *", "\t * \t", "　**　"]) {
    for (const encoding of ["utf8", "gb18030", "utf16-le", "utf16-be"]) {
      const marked = parseBankCsv(
        iconv.encode(
          fixtures.ccb_credit.replace("20260924,", `${prefix}20260924,`),
          encoding,
          { addBOM: true },
        ),
        account("ccb_credit"),
      );
      assert.equal(marked.errors.length, 0, `${prefix}/${encoding}`);
      assert.equal(marked.rows.length, credit.rows.length);
      assert.equal(marked.rows[0].transaction_date, "2026-09-24");
      assert.equal(marked.rows[0].fingerprint, credit.rows[0].fingerprint);
      assert.equal(marked.rows[0].amount, credit.rows[0].amount);
      assert.equal(marked.rows[0].source_metadata["交易日"], `${prefix}20260924`);
      assert.equal(marked.rows[0].source_metadata.card_number, "1234");
    }
  }
  for (const invalidDate of ["*20260229", "*2026*0924", "*20260924*", "*"]) {
    const marked = parseBankCsv(
      Buffer.from(fixtures.ccb_credit.replace("20260924,", `${invalidDate},`)),
      account("ccb_credit"),
    );
    assert.equal(marked.errors.length, 1);
    assert.equal(marked.rows.length, 2);
  }
  const multi = parseBankCsv(Buffer.from(fixtures.ccb_credit.replace("********1234", "6222333344440001")), { ...account("ccb_credit"), identity_suffix: "9999" });
  assert.equal(multi.errors.length, 0);
  assert.equal(multi.rows[0].account_number_last4, "0001");
  assert.equal(multi.rows[1].account_number_last4, "1234");
  assert.equal(multi.rows[0].counterparty_account_last4, null);
  assert(!JSON.stringify(multi).includes("6222333344440001"));
  assert.equal(multi.rows[0].source_metadata["信用卡卡号"], "0001");
  // Fingerprint remains the legacy source identity, calculated before metadata redaction.
  assert.equal(multi.rows[0].fingerprint, createHash("sha256").update(JSON.stringify([
    "ccb_credit", "2026-09-24", "2026-09-25", "CNY", "-23.1", ["6222333344440001", "消费", "测试商店, 分店"]
  ])).digest("hex"));
  assert.equal(normalizeQuery({ accountNumberLast4: "0001", counterpartyAccountLast4: "1234", q: "商店%" }).q, "商店%");
  assert.throws(() => normalizeQuery({ accountNumberLast4: "12345" }));
  const bnz = parseBankCsv(Buffer.from(fixtures.bnz), account("bnz"));
  assert.equal(bnz.rows[0].amount, "-12.3");
  assert.equal(bnz.rows[0].classification, "spending");
  assert.equal(bnz.rows[0].account_number_last4, "1234");
  assert.equal(bnz.rows[0].source_metadata["This Party Account"], "1234");
  assert.equal(debit.rows[0].account_number_last4, "1234");
  const parsedOther = parseBankCsv(Buffer.from(fixtures.bnz.replaceAll(",---,", ",03-9999-7654321-002,")), account("bnz"));
  assert.equal(parsedOther.rows[0].counterparty_account_last4, "1002");
  assert(!JSON.stringify(parsedOther).includes("03-9999-7654321-002"));
  assert.equal(debit.rows[1].counterparty_account_last4, "9876");
  assert.equal(debit.rows[1].source_metadata["对方账号"], "9876");
  assert.equal(parseBankCsv(Buffer.from(fixtures.ccb_debit.replace("账　　号：********1234", "账户信息缺失")), account("ccb_debit")).rows[0].account_number_last4, "1234");
  assert.equal(parseBankCsv(Buffer.from(fixtures.ccb_credit.replaceAll("********1234", "***123")), account("ccb_credit")).rows[0].account_number_last4, null);
  assert.equal(bnz.rows[1].classification, "income");
  assert.equal(bnz.rows[2].classification, "review");
  const identical = fixtures.bnz + fixtures.bnz.split("\r\n")[1] + "\r\n";
  const preserved = parseBankCsv(Buffer.from(identical), account("bnz"));
  assert.equal(preserved.rows.length, 4);
  assert.equal(preserved.rows[0].fingerprint, preserved.rows[3].fingerprint);
  assert.equal(
    parseBankCsv(
      Buffer.from(fixtures.bnz.replace("-12.30", "-12.3000")),
      account("bnz"),
    ).rows[0].fingerprint,
    bnz.rows[0].fingerprint,
  );
  const bad = parseBankCsv(
    Buffer.from(fixtures.bnz.replace("-12.30", "NaN")),
    account("bnz"),
  );
  assert.equal(bad.errors.length, 1);
  assert.equal(bad.rows.length, 2);
  assert.equal(
    parseBankCsv(
      Buffer.from(fixtures.bnz.replace("Sample, Store", "Sample\nStore")),
      account("bnz"),
    ).rows.length,
    3,
  );
  assert.equal(
    parseBankCsv(
      Buffer.from(fixtures.bnz.replace("Sample, Store", 'Sample ""Store""')),
      account("bnz"),
    ).rows.length,
    3,
  );
  assert.equal(
    parseBankCsv(Buffer.from(fixtures.ccb_credit), {
      ...account("ccb_credit"),
      default_currency: "NZD",
    }).errors.length,
    3,
  );
  assert.equal(
    parseBankCsv(Buffer.from(fixtures.ccb_credit), {
      ...account("ccb_credit"),
      identity_suffix: "9999",
    }).errors.length,
    0,
  );
  assert.throws(() =>
    parseBankCsv(Buffer.from(fixtures.ccb_debit), {
      ...account("ccb_debit"),
      identity_suffix: "9999",
    }),
  );
  // Covers: SPEND-PARSE-001
  assert.throws(() =>
    decodeBankCsv(Buffer.from([0xef, 0xbb, 0xbf, 0xff]), "ccb_debit"),
  );
  assert.throws(() =>
    decodeBankCsv(Buffer.from([0xff, 0xfe, 0x00]), "ccb_debit"),
  );
  assert.throws(() =>
    decodeBankCsv(Buffer.from([0x81]), "ccb_debit", "gb18030"),
  );
  assert.throws(() =>
    decodeBankCsv(Buffer.from(fixtures.bnz + "\ufffd"), "bnz"),
  );
  assert.throws(() => decodeBankCsv(Buffer.alloc(CSV_MAX_BYTES + 1), "bnz"));
  assert.throws(() =>
    decodeBankCsv(
      iconv.encode(fixtures.ccb_debit, "utf16-le", { addBOM: true }),
      "ccb_debit",
      "utf-8",
    ),
  );
  const ambiguous = Buffer.from(
    fixtures.bnz.replace("Sample, Store", "中文商店"),
    "utf8",
  );
  assert.throws(() => decodeBankCsv(ambiguous, "bnz"), /多种可能/);
  assert.equal(
    parseBankCsv(ambiguous, account("bnz"), "utf-8").rows[0].description,
    "中文商店 · ref1",
  );
  assert.equal(
    normalizeRow({
      account_id: account("bnz").id,
      transaction_date: "2026-09-24",
      description: "test",
      amount: "-99999999999999.999999",
      classification: "spending",
    }).amount,
    "-99999999999999.999999",
  );
  assert.throws(() =>
    normalizeRow({
      account_id: account("bnz").id,
      transaction_date: "2026-09-24",
      description: "test",
      amount: "-1",
      classification: "income",
    }),
  );
  assert.throws(() =>
    normalizeAccount({ ...account("bnz"), source_format: "other" }),
  );
  assert.equal(normalizeQuery({ month: "2026-02" }).to, "2026-02-28");
  assert.throws(() => normalizeQuery({ month: "2026-02", from: "2026-02-01" }));
  assert.throws(() => normalizeQuery({ classification: "purchase" }));
  const pdf = Buffer.from("%PDF-1.7\ntest");
  validatePdfBytes(pdf, createHash("sha256").update(pdf).digest("hex"));
  assert.throws(() => validatePdfBytes(Buffer.from("not pdf"), "0".repeat(64)));
  assert.throws(() =>
    validateAttachmentKey(account("bnz").id, "statements/other/file.pdf"),
  );
  for (const method of ["POST", "PATCH", "DELETE", "GET"]) {
    let required = "";
    await spendingRoute(
      {
        rawPath: "/spending/unknown",
        requestContext: { http: { method } },
      } as APIGatewayProxyEventV2,
      async (_e, role) => {
        required = role;
        return {
          id: account("bnz").id,
          role: "admin",
          email: "test@example.invalid",
        };
      },
    );
    assert.equal(required, method === "GET" ? "viewer" : "admin");
  }
  const actor: AuthenticatedUser = {
    id: account("bnz").id,
    role: "admin",
    email: "test@example.invalid",
  };
  const id = actor.id,
    key = `statements/pending/${id}/${id}.csv`,
    pdfKey = key.replace(".csv", ".pdf");
  // Covers: SPEND-ACCESS-001
  // Both download services must read a statement before signing. Block the
  // configuration and data transports even if the route guard regresses.
  const send = SSMClient.prototype.send, fetch = globalThis.fetch;
  const unexpected = async (): Promise<never> => { throw new Error("Unexpected client call"); };
  try {
    SSMClient.prototype.send = unexpected;
    globalThis.fetch = unexpected;
    for (const child of ["csv", "attachment"]) {
      const response = await spendingRoute({
        rawPath: "/spending/statements/" + id + "/" + child,
        requestContext: { http: { method: "GET" } },
      } as APIGatewayProxyEventV2, async (_event, role) => {
        assert.equal(role, "viewer");
        return { ...actor, role: "viewer", accountScope: { mode: "all" } };
      });
      assert.equal(response.statusCode, 403);
      assert.deepEqual(JSON.parse(response.body!), {
        success: false, error: { code: "FORBIDDEN", message: "原始文件仅管理员可下载。" },
      });
      assert.equal(response.headers?.location, undefined);
    }
  } finally {
    SSMClient.prototype.send = send;
    globalThis.fetch = fetch;
  }
  let batch = {
    id,
    account_id: id,
    status: "draft",
    expires_at: "2099-01-01T00:00:00Z",
    preview: null,
    preview_token: null,
  } as AccountStatement;
  let commitCount = 0, copyCount = 0;
  const csvBytes = Buffer.from(fixtures.bnz),
    csvHash = createHash("sha256").update(csvBytes).digest("hex");
  const priorBucket = process.env.STATEMENT_BUCKET_NAME;
  Object.assign(process.env, {PROJECT_ID:"family-ledger",RESOURCE_PREFIX:"fl",ENVIRONMENT_NAME:"test",DATABASE_BINDING_STATE:"bound",ENABLE_RUNTIME:"true",ENDPOINT_BINDING_STATE:"resolved",EXPECTED_AWS_ACCOUNT_ID:"000000000000",AWS_REGION:"ap-southeast-2",STATEMENT_BUCKET_NAME:"fl-test-attachments-000000000000-ap-southeast-2"});
  const deps = {
    ...importDependencies,
    getBatch: async () => batch,
    getAccount: async () => account("bnz"),
    head: async () => ({
      $metadata: {},
      VersionId: "exact-upload-version",
      ContentLength: csvBytes.length,
      ContentType: "text/csv",
      Metadata: {
        sha256: csvHash,
        filename: Buffer.from("sample.csv").toString("base64"),
      },
    }),
    // Covers: SPEND-VERSION-001
    read: async (_b: string, _k: string, v: string) => {
      assert.equal(v, "exact-upload-version");
      return csvBytes;
    },
    copy: async (_b: string, _k: string, _s: string, v: string) => {
      assert.equal(v, "exact-upload-version");
      copyCount++;
      return "permanent-version";
    },
    rpc: async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
      if (name === "spending_duplicate_counts") return {} as T;
      if (name === "set_spending_preview") {
        const p = args.payload as { preview: SpendingPreview };
        batch = {
          ...batch,
          status: "preview",
          preview: JSON.parse(JSON.stringify(p.preview)) as SpendingPreview,
          preview_token: id,
          csv_file_key: key,
          csv_file_version: "exact-upload-version",
        };
        return id as T;
      }
      if (name === "commit_spending_import") {
        assert.equal(args.permanent_version, "permanent-version");
        commitCount++;
        batch = {
          ...batch,
          status: "committed",
          csv_file_version: "permanent-version",
        };
        return id as T;
      }
      throw new Error("Unexpected RPC");
    },
  };
  try {
    await assert.rejects(() =>
      previewCsv(id, { key: "statements/another/file.csv" }, actor, deps),
    );
    await assert.rejects(() =>
      previewCsv(id, { key }, actor, {
        ...deps,
        head: async () => ({
          ...(await deps.head()),
          Metadata: { sha256: "0".repeat(64), filename: "dGVzdA==" },
        }),
      }),
    );
    await previewCsv(id, { key }, actor, deps);
    assert.equal(batch.preview?.rows.length, 3);
    assert.deepEqual(batch.preview?.warningDetails, [{ warningIndex: 0, detail: { reason: "bnzCurrency", currency: "NZD" } }]);
    const cs = batch.preview!.rows.map((r) => ({
      row_number: r.row_number,
      skip: false,
      classification: r.classification,
      tag: null,
      allow_duplicate: false,
    }));
    // Covers: SPEND-PREVIEW-001
    const mixed = { ...batch, preview: { ...batch.preview!, errors: bad.errors } };
    await assert.rejects(
      commitCsv(id, { token: id, choices: cs }, actor, { ...deps, getBatch: async () => mixed }),
      { statusCode: 400, details: { kind: "workflow", reason: "STATEMENT_CSV_ERRORS" } },
    );
    assert.equal(copyCount, 0);
    assert.equal(commitCount, 0);
    // Covers: SPEND-COMMIT-001
    await assert.rejects(() =>
      commitCsv(
        id,
        { token: "00000000-0000-4000-8000-000000000002", choices: cs },
        actor,
        deps,
      ),
    );
    await assert.rejects(() =>
      commitCsv(id, { token: id, choices: cs.slice(1) }, actor, deps),
    );
    await assert.rejects(() =>
      commitCsv(id, { token: id, choices: cs }, actor, {
        ...deps,
        copy: async () => {
          throw new Error("storage unavailable");
        },
      }),
    );
    assert.equal(commitCount, 0);
    if (batch.preview) delete batch.preview.warningDetails;
    await commitCsv(id, { token: id, choices: cs }, actor, deps);
    assert.equal(commitCount, 1);
    const pdfHash = createHash("sha256").update(pdf).digest("hex");
    let attached: Record<string, unknown> | undefined;
    const pdfDeps = {
      ...attachmentDependencies,
      getStatement: async () => batch,
      head: async () => ({
        $metadata: {},
        VersionId: "pdf-upload-version",
        ContentLength: pdf.length,
        ContentType: "application/pdf",
        Metadata: { sha256: pdfHash, filename: "c2FtcGxlLnBkZg==" },
      }),
      read: async (_b: string, _k: string, v: string) => {
        assert.equal(v, "pdf-upload-version");
        return pdf;
      },
      copy: async () => "pdf-permanent-version",
      saveSpendingRecord: async (
        _t: unknown,
        _id: unknown,
        v: Record<string, unknown>,
      ) => {
        attached = v;
        return id;
      },
    };
    await assert.rejects(() =>
      finishStatementUpload(id, { key: pdfKey }, actor, {
        ...pdfDeps,
        copy: async () => {
          throw new Error("storage unavailable");
        },
      }),
    );
    assert.equal(attached, undefined);
    await finishStatementUpload(id, { key: pdfKey }, actor, pdfDeps);
    assert.equal(attached?.source_file_version, "pdf-permanent-version");
    assert.equal(attached?.source_file_key, pdfKey.replace("/pending/", "/"));
    // Covers: SPEND-CANCEL-001
    batch = { ...batch, status: "cancelled", preview_token: null };
    const noRead = { ...deps, head: async () => { throw new Error("Must not read cancelled upload"); } };
    await assert.rejects(() => previewCsv(id, { key }, actor, noRead), /导入已结束/);
    await assert.rejects(() => commitCsv(id, { token: id, choices: cs }, actor, deps), /预览已变化/);
    await assert.rejects(() => finishStatementUpload(id, { key: pdfKey }, actor, pdfDeps), /已取消/);
  } finally {
    if (priorBucket === undefined) delete process.env.STATEMENT_BUCKET_NAME;
    else process.env.STATEMENT_BUCKET_NAME = priorBucket;
  }
  console.log(
    "Spending parser: 24 encoding/layout combinations, strict errors, CN/NZ dates, signs, classification, precision, storage failures/version pinning and route roles passed.",
  );
}
void main();

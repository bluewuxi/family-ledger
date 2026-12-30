import { createHash } from "node:crypto";
import { movementIntentJson } from "@family-ledger/shared";
import { jointSessionStatus } from "../packages/shared/src/marketCalendar";
import { applyHistoryTrial, compareMarketSession, recheckInferred } from "../apps/jobs/src/services/sessionComparison";
import { createLedgerBackupObject, prepareLedgerRestoreRows, type LedgerBackupPayload } from "../apps/jobs/src/services/ledgerBackupBundle";
import { normalizeLedgerBackupRows } from "../apps/jobs/src/repositories/ledgerBackupRepository";
import { RESTORE_ORDER } from "../apps/jobs/src/services/ledgerRestoreOrder";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { snapshotBatchTransaction } from "./kernel-nta-repair-sql";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { createServer } from "node:net";
import { calculatePortfolioSnapshotValuation, type HoldingSummary, type InvestmentAccount, type ExchangeRateRecord } from "@family-ledger/shared";

async function main() {
  const bin = "C:/Program Files/PostgreSQL/17/bin";
  assert(existsSync(join(bin, "psql.exe")));
  const temporary = mkdtempSync(join(tmpdir(), "backup-restore-pg-")), data = join(temporary, "data");
  const server = createServer(); await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
  const address = server.address(); assert(address && typeof address !== "string"); const port = address.port;
  await new Promise<void>(r => server.close(() => r()));
  const exe = (name: string) => join(bin, `${name}.exe`);
  const args = ["-h", "127.0.0.1", "-p", String(port), "-U", "postgres", "-d", "postgres", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"];
  const sql = (input: string) => execFileSync(exe("psql"), args, { input, encoding: "utf8", windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }).trim();
  let started = false;
  try {
    execFileSync(exe("initdb"), ["-D", data, "-U", "postgres", "-A", "trust", "--encoding=UTF8", "--no-locale"], { windowsHide: true, stdio: "pipe" });
    execFileSync(exe("pg_ctl"), ["-D", data, "-l", join(temporary, "server.log"), "-o", `-h 127.0.0.1 -p ${port}`, "-w", "start"], { windowsHide: true, stdio: "ignore" }); started = true;


    sql(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
      create table auth.users(id uuid primary key,email text,created_at timestamptz default now());
      create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
    const migrations = readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort();
    for(const migration of migrations) {

      if (migration.endsWith("_market_sessions.sql")) {
        sql("begin;"+readFileSync(join("supabase/migrations",migration),"utf8")+"\nrollback;");
        assert.equal(sql("select to_regclass('public.market_sessions') is null"),"t");
        assert.equal(sql("select to_regprocedure('public.export_ledger_backup(uuid)') is not null"),"t");
      }
      if (migration.endsWith("_fund_calendars.sql")) {
        const migrationSql = readFileSync(join("supabase/migrations", migration), "utf8");
        const count = sql("select count(*) from instruments where asset_type='pie_fund'");
        assert(Number(count) > 0);
        assert.throws(() => sql("begin; update instruments set asset_type='mutual_fund' where asset_type='pie_fund';" + migrationSql), /Reconcile existing mutual funds/);
        sql("begin;" + migrationSql + " rollback;");
        assert.equal(sql("select count(*) from instruments where asset_type='pie_fund'"), count);
      }
      sql("begin;\n" + readFileSync(join('supabase/migrations',migration),'utf8') + "\ncommit;");
    }

    assert.throws(() => sql("update instruments set asset_type='pie_fund'"), /instruments_asset_type_check/);
    assert.throws(() => sql("update instruments set price_publication_lag=-1"), /check constraint/);
    const cashFixture = `begin;
      insert into instruments(symbol,short_name,name,market_region,exchange,currency,asset_type,active) values
        ('C1','First','First','US','CASH','USD','cash',false),
        ('C2','Second','Second','US','CASH','NZD','cash',true),
        ('S1','Stock','Stock','US','TEST','USD','stock',true),
        ('S2','Other','Other','US','TEST','USD','stock',true);`;
    for (const statement of [
      "update instruments set currency='USD' where symbol='C2'",
      "update instruments set asset_type='cash' where symbol='S1'",
      ...["true","false"].map(active => `insert into instruments(symbol,short_name,name,market_region,exchange,currency,asset_type,active)
        values ('C3','Third','Third','US','CASH','USD','cash',${active})`)
    ]) assert.throws(() => sql(cashFixture + statement + "; rollback;"), /instruments_unique_cash_currency/);
    assert.equal(sql(cashFixture + "update instruments set active=true where symbol='C1' returning currency; rollback;"), "USD");
    sql('create database restore_target template postgres');
    const targetArgs = args.map((v,i)=>i>0 && args[i-1]==='-d' ? 'restore_target' : v);
    const targetSql = (input: string) => {
      const script = join(temporary,"restore.sql");
      writeFileSync(script,input);
      return execFileSync(exe('psql'),[...targetArgs,"-f",script],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']}).trim();
    };
    const id = (n: number) => '00000000-0000-4000-8000-'+String(n).padStart(12,'0');
    sql("update instruments set price_publication_lag=2, underlying_exchange='NASDAQ' where asset_type='mutual_fund'");
    sql(`insert into app_users(id,email) values('${id(1)}','fixture@example.invalid');
      insert into profiles(id,email) values('${id(1)}','fixture@example.invalid');
      insert into user_roles(user_id,role) values('${id(1)}','admin');
      insert into investment_accounts(id,name,account_type,base_currency,created_by_user_id) values('${id(2)}','Fixture','brokerage','USD','${id(1)}');
      insert into instruments(id,symbol,short_name,name,market_region,exchange,currency,asset_type) values
        ('${id(3)}','CASH','Cash','Cash','US','CASH','USD','cash'),('${id(4)}','TEST','Test','Test','US','TEST','USD','stock');
      insert into transactions(id,account_id,instrument_id,transaction_type,trade_date,gross_amount,currency) values
        ('${id(5)}','${id(2)}','${id(3)}','opening_balance','2026-10-01',12345678901234.123456,'USD');
      insert into transactions(id,account_id,instrument_id,transaction_type,trade_date,quantity,price,gross_amount,currency) values
        ('${id(6)}','${id(2)}','${id(4)}','buy','2026-10-02',2,10,20,'USD');
      insert into transactions(id,account_id,instrument_id,transaction_type,trade_date,gross_amount,currency,transaction_source,linked_transaction_id) values
        ('${id(7)}','${id(2)}','${id(3)}','withdrawal','2026-10-02',20,'USD','generated_cash_leg','${id(6)}');
      insert into exchange_rates(rate_date,from_currency,to_currency,rate,provider) values('2026-10-01','NZD','USD',0.6123456789,'fixture');
      insert into instrument_prices(instrument_id,price_date,close_price,currency,provider) values('${id(4)}','2026-10-02',11,'USD','manual');
      insert into portfolio_snapshot_headers(id,snapshot_date,usd_to_nzd_rate,usd_to_cny_rate) values('${id(8)}','2026-10-02',1.6,7);
      insert into portfolio_account_snapshots(portfolio_snapshot_id,snapshot_date,account_id,account_name,market_value_usd) values('${id(8)}','2026-10-02','${id(2)}','Fixture',12345678901236.123456);
      insert into spending_accounts(id,name,source_format,default_currency) values('${id(9)}','Fixture bank','bnz','NZD');
      insert into statement_rows(account_id,transaction_date,description,amount,classification) values('${id(9)}','2026-10-02','Fixture expense',-12.123456,'spending');
      insert into education_reserve_entries(fund_id,entry_date,entry_type,currency,amount) select id,'2026-10-02','contribution','NZD',100 from education_reserve_funds;
      insert into kernel_nta_refresh_state(instrument_id,pending_snapshot_from) select id,'2026-10-02' from instruments where symbol='KERNEL_SP500_UNHEDGED';`);
    sql(`insert into kernel_price_anchors(id,instrument_id,anchor_date,kernel_unit_price,proxy_symbol,proxy_currency,proxy_close,proxy_price_date,proxy_fetched_at,created_by_user_id,proxy_value_type,proxy_announcement_id,proxy_published_at)
      select '${id(20)}',id,'2026-10-01',6.1234567890,'USF.NZ','NZD',23.1234567890,'2026-10-02','2026-10-02T00:00Z','${id(1)}','nta',101,'2026-10-02T00:00Z' from instruments where symbol='KERNEL_SP500_UNHEDGED';
      insert into kernel_price_anchors(id,instrument_id,anchor_date,kernel_unit_price,proxy_symbol,proxy_currency,proxy_close,proxy_price_date,proxy_fetched_at,created_by_user_id,proxy_value_type,proxy_announcement_id,proxy_published_at,derived_from_anchor_id)
      select '${id(19)}',instrument_id,anchor_date,kernel_unit_price,proxy_symbol,proxy_currency,24,'2026-10-02',proxy_fetched_at,created_by_user_id,'nta',102,proxy_published_at,id from kernel_price_anchors where id='${id(20)}';`);
    sql(`insert into account_statements(account_id,status,source_file_key,source_file_version,source_file_name,source_file_size,file_sha256) values('${id(9)}','document','statements/retained/fixture.pdf','synthetic-version','fixture.pdf',10,repeat('a',64));
      insert into dashboard_instrument_quotes(instrument_id,quote_date,quote_price,currency,provider,fetched_at) values('${id(4)}','2026-10-02',11.1234567890,'USD','fixture','2026-10-02T00:00Z');
      insert into monthly_reviews(month,family_notes,review_status) values('2026-10','Fixture notes','in_progress');
      insert into job_runs(id,job_name,status,job_started_at,triggered_by_user_id) values('${id(30)}','fixture','succeeded','2026-10-02T00:00Z','${id(1)}');
      insert into data_provider_runs(job_run_id,provider,data_kind,status,provider_started_at) values('${id(30)}','fixture','instrument_prices','succeeded','2026-10-02T00:00Z');`);
    sql(`insert into account_ledger_grants values('${id(1)}','${id(2)}'); insert into account_spending_grants values('${id(1)}','${id(9)}'); insert into account_education_grants select '${id(1)}',id from education_reserve_funds;
      insert into account_access_audit(actor_id,target_id,previous_scope,next_scope) values('${id(1)}','${id(1)}','{}','{}');`);
    assert.equal(sql(`select active from instruments where id='${id(4)}'`), 't');
    sql(`update instruments set active=false where id='${id(4)}'`);
    const revision = sql('select get_ledger_write_revision()');
    const parent = JSON.stringify({account_id:id(2),instrument_id:id(3),transaction_type:'deposit',trade_date:'2026-10-02',gross_amount:'42',fee:'0',tax:'0',currency:'USD',transaction_source:'manual',created_at:'2026-10-02T12:00:00Z'});
    const commitIntent = (transactionId: string, fingerprint = 'a'.repeat(64), rev = revision, requestKey=id(31)) => `select commit_transaction_create_idempotent('create','${transactionId}','${rev}','${id(1)}','${parent}'::jsonb,null,null,'[]'::jsonb,true,'${requestKey}','${fingerprint}');`;
    const asyncSql = (input: string) => new Promise<string>((resolve,reject)=>{
      const child=execFile(exe('psql'),args,{encoding:'utf8',windowsHide:true},(error,stdout,stderr)=>error?reject(new Error(stderr)):resolve(stdout.trim()));
      child.stdin!.end(input);
    });
    const pair = await Promise.all([asyncSql(commitIntent(id(32))),asyncSql(commitIntent(id(33)))]);
    assert.equal(pair[0],pair[1], 'Concurrent retries return the identical original result');
    const original = JSON.parse(pair[0]);
    assert.equal(sql(`select count(*) from transactions where id in ('${id(32)}','${id(33)}')`),'1');
    assert.equal(sql(commitIntent(id(34))),pair[0], 'Stale revision replay succeeds after lost response');
    const oldToken=sql('select token::text from snapshot_repair_state where id');
    sql(`insert into exchange_rates(rate_date,from_currency,to_currency,rate,provider) values('2026-10-31','NZD','USD',0.625,'late-fixture')`);
    const repairToken=sql('select token::text from snapshot_repair_state where id');
    assert.notEqual(repairToken,oldToken);
    assert.equal(sql(`select advance_snapshot_repair('${oldToken}',null)`),'f','Old worker cannot clear late FX invalidation');
    const cash=sql(`select sum(case when transaction_type in ('opening_balance','deposit') then gross_amount when transaction_type='withdrawal' then -gross_amount else 0 end)::text from transactions where instrument_id='${id(3)}'`);
    assert.equal(cash,'12345678901256.123456','Concurrent retry changes cash exactly once');
    const holdings=[{accountId:id(2),accountName:'Fixture',instrumentId:id(3),instrumentName:'Cash',currency:'USD',assetType:'cash',quantity:cash,warnings:[]},
      {accountId:id(2),accountName:'Fixture',instrumentId:id(4),instrumentName:'Test',currency:'USD',assetType:'stock',quantity:'2',costAmount:'20',costAmountUsd:'20',warnings:[]}] as unknown as HoldingSummary[];
    const repairValuation=(date:string)=>calculatePortfolioSnapshotValuation({snapshotDate:date,accounts:[{id:id(2),name:'Fixture'}] as InvestmentAccount[],holdings,
      prices:[{id:'price',instrumentId:id(4),priceDate:'2026-10-02',closePrice:'11',currency:'USD',source:'manual',createdAt:'2026-10-02',updatedAt:'2026-10-02',isAdjusted:false}],
      fxRates:[{id:'fx',rateDate:'2026-10-31',fromCurrency:'NZD',toCurrency:'USD',rate:'0.625',rateType:'valuation',provider:'late-fixture',createdAt:'2026-10-31',updatedAt:'2026-10-31'}] as ExchangeRateRecord[]});
    const saveRepaired=(date:string)=>sql(`select upsert_portfolio_snapshot('${JSON.stringify(repairValuation(date))}'::jsonb,'${sql('select get_ledger_write_revision()')}')`);
    saveRepaired('2026-10-31');
    assert.equal(sql(`select advance_snapshot_repair('${repairToken}','2026-11-01')`),'t');
    // Simulated interruption: no in-memory progress is carried into resumed work.
    assert.match(sql(`select snapshot_date from snapshot_maintenance_dates('2026-11-01',30,'2026-10-01') where snapshot_date='2026-11-01'`),/2026-11-01/);
    saveRepaired('2026-11-01');
    assert.equal(sql(`select advance_snapshot_repair('${repairToken}','2026-11-02')`),'t');
    assert.equal(sql(`select market_value_usd::text from portfolio_account_snapshots where account_id='${id(2)}' and snapshot_date='2026-11-01'`),'12345678901278.123456');
    assert.equal(sql(`select usd_to_nzd_rate::text from portfolio_snapshot_headers where snapshot_date='2026-11-01'`),'1.6000000000');
    console.log('Combined concurrent-create, delayed-FX, weekend-boundary repair, stale completion rejection and resumed progress: passed');
    assert.throws(()=>sql(commitIntent(id(34),'b'.repeat(64))), /Idempotency key content conflict/);
    sql(`delete from transactions where id='${original.id}'`);
    assert.equal(sql(commitIntent(id(34))),pair[0], 'Deleted transaction retains its replay tombstone');
    sql(`update user_roles set is_active=false where user_id='${id(1)}'`);
    assert.throws(()=>sql(commitIntent(id(34))),/Active administrator required/);
    sql(`update user_roles set is_active=true where user_id='${id(1)}'`);
    assert.throws(()=>sql(commitIntent(id(34),'c'.repeat(64),'stale',id(35))),/Atomic transaction write failed/);
    assert.equal(sql(`select count(*) from transaction_create_requests where request_key='${id(35)}'`),'0','Failed commit does not reserve a key');
    assert.equal(sql("select has_function_privilege('authenticated','find_transaction_create_replay(uuid,uuid,text)','execute')"),'f');
    sql(`update instruments set price_source='yahoo_finance',price_source_symbol='TEST',price_update_enabled=true where id='${id(4)}';
      select ensure_price_acquisition('yahoo_finance','${id(4)}','daily_history','2026-11-01');`);
    const acquisitionToken = sql(`select lease_token from claim_price_acquisition('yahoo_finance','${id(4)}','daily_history','2026-11-01',120,false)`);
    const recoveredPrice = JSON.stringify([{ instrumentId:id(4),priceDate:'2026-11-01',closePrice:'12345678901234.1234567890',currency:'USD',provider:'Yahoo Finance',sourceSymbol:'TEST',fetchedAt:'2026-11-02T00:00:00Z' }]);
    sql(`select complete_price_acquisition('${acquisitionToken}','success',null,0,'${recoveredPrice}');
      select ensure_price_acquisition('yahoo_finance','${id(4)}','daily_history','2026-11-02');
      select lease_token from claim_price_acquisition('yahoo_finance','${id(4)}','daily_history','2026-11-02',120,false);
      insert into snapshot_pending_dates(snapshot_date,missing_instrument_ids,missing_fx_currencies) values('2026-11-02','["${id(4)}"]','[]');`);
    const beforeActualRevision=sql('select get_ledger_write_revision()');
    const pendingKernel=JSON.parse(sql(`select save_kernel_actual_anchor((select id from instruments where price_source='kernel_estimate'),'2026-10-30',6.61,'Kernel chart',2,'${id(1)}','2026-11-04T00:00Z')`));
    assert.equal(pendingKernel.anchor.pairing_status,'pending');
    assert.notEqual(sql('select get_ledger_write_revision()'),beforeActualRevision);
    assert.equal(sql("select is_available from portfolio_snapshot_headers where snapshot_date='2026-10-31'"),'f','Actual input invalidates existing snapshots under revision protection');
    sql(`insert into kernel_price_anchors(instrument_id,anchor_date,kernel_unit_price,proxy_symbol,proxy_currency,proxy_close,proxy_price_date,proxy_fetched_at,created_by_user_id,proxy_value_type,proxy_announcement_id,proxy_published_at,derived_from_anchor_id,nta_mapping_version)
      select instrument_id,anchor_date,kernel_unit_price,proxy_symbol,proxy_currency,23.7,anchor_date,proxy_fetched_at,created_by_user_id,'nta',101,'2026-10-01T00:00Z',id,2 from kernel_price_anchors where id='${id(20)}';
      update kernel_nta_refresh_state set nta_observations='{"v2:2026-10-01":{"unit_nta":"23.7","announcement_id":101,"published_at":"2026-10-01T00:00:00Z"}}';`);
    const operatorState=()=>({revision:sql('select get_ledger_write_revision()'),fingerprint:sql('select md5(export_ledger_backup()::text)')});
    const operatorTarget=sql("select id from instruments where price_source='kernel_estimate'");
    const operatorToken=sql("select refresh_token from kernel_nta_refresh_state where instrument_id='"+operatorTarget+"'");
    const batchValues=Array.from({length:35},(_,i)=>{const d=new Date('2026-10-01T00:00Z');d.setUTCDate(d.getUTCDate()+i);return repairValuation(d.toISOString().slice(0,10));});
    const beforeBatch=sql('select export_ledger_backup()::text');
    assert.throws(()=>sql(snapshotBatchTransaction(operatorState(),batchValues.slice(0,30),operatorTarget,'00000000-0000-4000-8000-000000000000')),/Kernel token drift/);
    assert.equal(sql('select export_ledger_backup()::text'),beforeBatch);
    sql(snapshotBatchTransaction(operatorState(),batchValues.slice(0,30),operatorTarget,operatorToken));
    // Resume from durable state after the first bounded transaction; no in-memory revision is reused.
    sql(snapshotBatchTransaction(operatorState(),batchValues.slice(30),operatorTarget,operatorToken));
    for(const v of batchValues)assert.equal(sql(`select market_value_usd::text from portfolio_account_snapshots where snapshot_date='${v.snapshotDate}' and account_id='${id(2)}'`),v.accounts[0].marketValueUsd??'');
    assert.throws(()=>snapshotBatchTransaction(operatorState(),batchValues,operatorTarget,operatorToken),/1–30/);
    const beforePending=sql("select to_jsonb(a)::text from portfolio_account_snapshots a where snapshot_date='2026-11-04'");
    sql(snapshotBatchTransaction(operatorState(),[{...repairValuation('2026-11-04'),publicationStatus:'pending',missingInstrumentIds:[operatorTarget],missingFxCurrencies:[]}],operatorTarget,operatorToken));
    assert.equal(sql("select is_available from portfolio_snapshot_headers where snapshot_date='2026-11-04'"),'f');
    assert.equal(sql("select to_jsonb(a)::text from portfolio_account_snapshots a where snapshot_date='2026-11-04'"),beforePending,'Pending publication preserves old account audit values');
    console.log('Exact operator SQL: 30+5 snapshot publications, token rejection, pending audit preservation and resumed revision chaining passed.');
    sql(`select write_investment_group('create',null,'Restore group',array['${id(4)}']::uuid[],'0','${id(1)}');update resource_revisions set revision=9007199254740993 where scope_key='investment_groups';`);
    // Restore an active reference, a derived value, exact basis and audit history without firing live work.
    sql(`insert into instruments(id,symbol,short_name,name,market_region,exchange,currency,asset_type,price_source,price_source_symbol,price_update_enabled)
        values('${id(90)}','FS_TEST','FS','Foundation fixture','NZ','INVESTNOW','NZD','mutual_fund','custom','FS_US_500',true);
      update instruments set price_update_enabled=true where id='${operatorTarget}';
      insert into instrument_prices(instrument_id,price_date,close_price,currency,provider,source_symbol)
        values('${id(90)}','2026-10-30',2,'NZD','FundRock','FS_US_500'),('${id(90)}','2026-12-01',3,'NZD','FundRock','FS_US_500');
      update kernel_nta_refresh_state set pending_snapshot_from=null;
      update kernel_nta_refresh_state set foundation_from='2026-12-01',foundation_id='${id(90)}';
      select reconcile_kernel_foundation();
      insert into instrument_prices(instrument_id,price_date,close_price,currency,provider,source_symbol)
        values('${id(90)}','2026-12-02',4,'NZD','FundRock','FS_US_500');
      select reconcile_kernel_foundation();
      delete from instrument_prices where instrument_id='${id(90)}' and price_date='2026-12-02';
      select reconcile_kernel_foundation();
      update kernel_nta_refresh_state set pending_snapshot_from='2026-12-01';`);
    assert.equal(sql("select count(*) from instrument_price_revisions where provider='Kernel Estimate (Foundation US 500)' and after_value='null'::jsonb"),"1");
    assert.equal(sql("select close_price from instrument_prices where provider='Kernel Estimate (Foundation US 500)'"),"9.9150000000");
    const sample = {
      exchange:"NASDAQ",session_date:"2026-11-02",rule_version:"sample",status:"PENDING",method:"INSUFFICIENT_EVIDENCE",
      checked_at:"2026-11-02T22:00:00Z",next_check_at:"2026-11-02T22:30:00Z",predecessor:"2026-10-30",
      from_date:"2026-10-30",through_date:"2026-11-02",yahoo_symbol:"^IXIC",eastmoney_symbol:"100.NDX",
      yahoo_outcome:"bars",eastmoney_outcome:"bars",yahoo_without_close:[],eastmoney_without_close:[],yahoo_dates:["2026-10-30"],eastmoney_dates:["2026-10-30"],attempt:1
    };
    const write = (changes: Record<string,unknown>, expected: number) =>
      "set role service_role;select record_market_session('"+JSON.stringify({...sample,...changes})+"'::jsonb,"+expected+");reset role;";
    const state = () => sql("select get_ledger_write_revision(),token,from_date from snapshot_repair_state");
    const before = state();
    const target = {venue:"NASDAQ" as const,fromDate:"2026-12-24",predecessor:"2026-12-24",toDate:"2026-12-25",
      checkedAt:"2026-12-25T22:10:00Z",attempt:1,expectedRevision:0,certify:()=>"first"};
    const history = async (url:string) => ({ok:true,status:200,json:async()=>url.includes("yahoo")
      ? {chart:{result:[{meta:{symbol:"^IXIC",currency:"USD",exchangeTimezoneName:"America/New_York",
        instrumentType:"INDEX",dataGranularity:"1d"},timestamp:[Date.parse("2026-12-24T15:00Z")/1000],
        indicators:{quote:[{open:[10]}]}}]}}
      : {rc:0,data:{market:100,code:"NDX",klines:["2026-12-24,10,-"]}}});
    const observed = (checkedAt:string,age:string|null="0") => async (url:string) => ({
      ...await history(url),
      headers:{get:(key:string)=>key==="date" ? new Date(checkedAt).toUTCString() : key==="age" ? age : null}
    });
    const initial = await compareMarketSession(target,observed(target.checkedAt));
    assert.equal(initial.next_check_at,"2026-12-25T22:30:00.000Z");
    const startPair = "begin;"+write(initial,0);
    const saved = JSON.parse(sql(startPair+"select to_jsonb(r) from market_session_revisions r;rollback;").split(/\s*\n/)[1]);
    const follow = {...target,prior:saved,expectedRevision:1,attempt:2,
      checkedAt:initial.next_check_at!,certify:()=>"second"};
    const fresh = observed(follow.checkedAt);
    const noCache = async (url:string) => ({...await history(url),headers:{get:(k:string)=>
      k==="date" ? new Date(follow.checkedAt).toUTCString() : k==="cache-control" ? "no-cache" : null}});
    const unverified = await compareMarketSession({...follow,certify:undefined},noCache);
    assert.equal(unverified.eastmoney_cache,"revalidation_required");
    assert.equal(unverified.status,"PENDING");
    const mixed = await compareMarketSession(follow,url=>url.includes("yahoo") ? observed(target.checkedAt,"7")(url) : noCache(url));
    assert.equal(mixed.yahoo_cache,"reused");
    assert.equal(mixed.yahoo_proof,null);
    assert.equal(mixed.status,"PENDING");
    const inferred = await compareMarketSession(follow,fresh);
    assert.equal(inferred.method,"DUAL_SOURCE_INFERRED");
    for (const transport of [history,observed(target.checkedAt),observed(follow.checkedAt,"7"),
      observed(follow.checkedAt,"bad"),observed(follow.checkedAt,null)]) {
      const stale = await compareMarketSession(follow,transport);
      assert.equal(stale.status,"PENDING");
      assert.equal(stale.yahoo_proof,null);
      assert.throws(()=>sql(startPair+write({...inferred,yahoo_cache:stale.yahoo_cache},1)),/cache evidence/);
    }
    assert.equal((await compareMarketSession({...follow,certify:undefined},fresh)).status,"PENDING");
    assert.equal((await compareMarketSession({...follow,certify:target.certify},fresh)).status,"PENDING");
    const early = "2026-12-25T22:24:59Z";
    assert.equal((await compareMarketSession({...follow,checkedAt:early},observed(early))).status,"PENDING");
    const third = {...follow,prior:{...inferred,revision:2},expectedRevision:2,attempt:3,
      checkedAt:"2026-12-25T22:50:00Z",certify:()=>"third"};
    const confirmed = await compareMarketSession(third,observed(third.checkedAt));
    assert.equal(confirmed.status,"CLOSED");
    assert.equal(sql(startPair+write(inferred,1)+write(confirmed,2)+"rollback;").split(/\s+/).join(","),"1,2,3");
    const reopened = await compareMarketSession(third,async url=>url.includes("yahoo") ? history(url) :
      {ok:true,status:200,json:async()=>({rc:0,data:{market:100,code:"NDX",klines:["2026-12-25,10,-"]}})});
    assert.equal(reopened.status,"OPEN");
    assert.equal(sql(startPair+write(inferred,1)+write(reopened,2)+"rollback;").split(/\s+/).join(","),"1,2,3");
    assert.equal((await compareMarketSession({...follow,attempt:1},fresh)).status,"PENDING");
    const notDue = "2026-12-25T22:25:00Z";
    assert.equal((await compareMarketSession({...follow,checkedAt:notDue},observed(notDue))).status,"PENDING");
    assert.equal(sql(startPair+write(inferred,1)+"rollback;").split(/\s+/).join(","),"1,2");
    assert.throws(()=>sql(startPair+write({...inferred,yahoo_proof:"first"},1)),/not certified/);
    assert.throws(()=>sql(startPair+write({...inferred,checked_at:"2026-12-25T22:24:59Z",
      confirmed_at:"2026-12-25T22:24:59Z"},1)),/not certified/);
    const comparison = await compareMarketSession({venue:"LSE",fromDate:"2026-12-23",toDate:"2026-12-24",
      attempt:1,expectedRevision:0,checkedAt:"2026-12-24T17:00:00Z"},async url => {
      if(url.includes("yahoo")) throw new Error("synthetic outage");
      return {ok:true,status:200,json:async()=>({rc:0,data:{code:"FTSE",market:100,klines:["2026-12-24,11,-,12,10,40"]}})};
    });
    assert.equal(comparison.status,"OPEN");
    assert.deepEqual(comparison.eastmoney_without_close,["2026-12-24"]);
    const comparisonWrite = "set role service_role;select record_market_session('"+JSON.stringify(comparison)+"',0);reset role;";
    assert.throws(()=>sql("begin;insert into market_session_policy values(true,'2026-12-01','listed-v1');"+comparisonWrite),/Comparison cannot publish/);
    assert.equal(sql("select market_check_targets('2026-12-24','ALL',null,false)"),"[]");
    assert.equal(sql("begin;insert into market_session_policy values(true,'2026-12-01','comparison-v1');"+
      "select jsonb_array_length(market_check_targets('2026-12-24','ALL',null,false));"+comparisonWrite+
      "select fund_session_evidence() is null, market_session_report('2026-12-24')#>>'{sessions,0,active}';rollback;")
      .split(/\s+/).join(","),"6,1,t|false");
    assert.equal(sql(comparisonWrite),"1");
    const transition = "begin;insert into market_session_policy values(true,'2026-12-24','listed-v1');";
    assert.equal(sql(transition+"select market_check_targets('2026-12-24','LSE',null,false)#>>'{0,rule_version}',"+
      "market_check_targets('2026-12-24','LSE',null,false)#>>'{0,revision}',"+
      "jsonb_array_length(market_check_targets('2026-12-25','ALL',null,true));rollback;"),"listed-v1|1|12");
    assert.equal(sql(transition+write({...comparison,attempt:2,checked_at:"2026-12-24T17:15:00Z",rule_version:"listed-v1"},1)+
      "select fund_session_evidence()#>>'{sessions,0,status}',market_session_report('2026-12-24')#>>'{sessions,0,active}';rollback;")
      .split(/\s+/).join(","),"2,OPEN|true");
    assert.equal(sql("select count(*) from market_session_policy"),"0");
    assert.throws(()=>sql(write({checked_at:"2026-11-02T21:14:59Z"},0)),/Incomplete session window/);
    assert.throws(()=>sql(write({yahoo_symbol:"SPY"},0)),/check constraint/);
    const race = await Promise.allSettled([asyncSql(write({},0)),asyncSql(write({},0))]);
    assert.equal(race.filter(r=>r.status==="fulfilled" && r.value==="1").length,1);
    assert.equal(race.filter(r=>r.status==="rejected" && /Stale market session/.test(String(r.reason))).length,1);
    assert.equal(sql(write({},1)),"1");
    assert.throws(()=>sql(write({},0)),/Stale market session/);
    assert.throws(()=>sql(write({checked_at:"2026-11-02T21:59:00Z"},1)),/Stale market session/);
    const correction = {checked_at:"2026-11-02T22:10:00Z",confirmed_at:"2026-11-02T22:10:00Z",
      status:"OPEN",method:"REVIEWED",actor_id:id(1),reason:"Fixture venue notice",next_check_at:null};
    assert.throws(()=>sql(write({...correction,actor_id:id(3)},1)),/Active administrator/);
    assert.throws(()=>sql(write({...correction,confirmed_at:"2026-11-02T21:14:59Z"},1)),/Incomplete session window/);
    assert.throws(()=>sql(write({...correction,status:"CLOSED",yahoo_dates:["2026-11-02"]},1)),/Conflicting trading/);
    const proven = {...correction,method:"BENCHMARK",actor_id:null,reason:null,yahoo_dates:["2026-11-02"]};
    assert.throws(()=>sql("begin;"+write(proven,1)+write({checked_at:"2026-11-02T22:11:00Z"},2)),/cannot be downgraded/);
    assert.throws(()=>sql("begin;"+write(proven,1)+write({...correction,status:"CLOSED",checked_at:"2026-11-02T22:11:00Z"},2)),/Conflicting trading/);
    const proxy = {exchange:"NYSE_ARCA",yahoo_symbol:"^GSPC",eastmoney_symbol:"100.SPX",yahoo_dates:["2026-11-02"]};
    const disputed = {...proxy,method:"VENUE_CONTROL_REQUIRED",checked_at:"2026-11-02T22:11:00Z"};
    const reviewed = {...proxy,...correction,status:"CLOSED",checked_at:"2026-11-02T22:12:00Z"};
    assert.equal(sql("begin;"+write({...proven,...proxy},0)+write(disputed,1)+write(reviewed,2)+"rollback;").split(/\s+/).join(","),"1,2,3");
    assert.throws(()=>sql("begin;"+write({...proven,...proxy,method:"VENUE_TRADE"},0)+write(reviewed,1)),/Conflicting trading/);
    assert.equal(sql(write(correction,1)),"2");
    assert.equal(state(),before);
    assert.throws(()=>sql(write({checked_at:"2026-11-02T22:11:00Z"},2)),/explicit correction/);
    for (const role of ["anon","authenticated","service_role"]) {
      for (const table of ["market_sessions","market_session_revisions","market_session_policy","instrument_session_gaps"]) {
        assert.equal(sql(`select relrowsecurity from pg_class where oid='${table}'::regclass`),"t");
        assert.equal(sql(`select has_table_privilege('${role}','${table}','insert,update,delete,truncate')`),"f");
        assert.equal(sql(`select has_table_privilege('${role}','${table}','select')`),role==="service_role"?"t":"f");
      }
      assert.equal(sql(`select has_function_privilege('${role}','record_market_session(jsonb,integer)','execute')`),role==="service_role"?"t":"f");
    }
    assert.equal(sql("select fund_session_evidence() is null"),"t");
    for (const role of ["anon","authenticated","service_role"]) {
      for (const rpc of ["fund_session_evidence()","kernel_anchor_publication()","market_session_report(date)",
        "market_check_targets(date,text,uuid,boolean)","manage_market_session(uuid,jsonb,jsonb)"]) {
        assert.equal(sql(`select has_function_privilege('${role}','${rpc}','execute')`),role==="service_role"?"t":"f");
      }
    }
    const activeFunds = "begin;insert into market_session_policy values(true,'2026-11-02','sample');";
    const readFunds = "set role service_role;select kernel_anchor_publication();reset role;rollback;";
    const fundEvidence = JSON.parse(sql(activeFunds+readFunds));
    assert.deepEqual(fundEvidence.evidence.sessions,[{exchange:"NASDAQ",session_date:"2026-11-02",status:"OPEN"}]);
    assert.equal(fundEvidence.evidence.latestNav[id(90)],"2026-12-01");
    assert.deepEqual(fundEvidence.anchors,JSON.parse(sql("select list_kernel_nta_anchors()")));
    const correctedFunds = JSON.parse(sql(activeFunds+write({...correction,status:"CLOSED",
      checked_at:"2026-11-02T22:20:00Z"},2)+readFunds).split("\n").at(-1)!);
    assert.deepEqual(correctedFunds.evidence.sessions,[{exchange:"NASDAQ",session_date:"2026-11-02",status:"CLOSED"}]);
    assert.deepEqual(correctedFunds.anchors,fundEvidence.anchors);
    assert.deepEqual(correctedFunds.evidence.latestNav,fundEvidence.evidence.latestNav);
    assert.equal(state(),before);
    const activeListing = `begin;
      update instruments set active=true, exchange='NASDAQ',price_source_exchange='NASDAQ' where id='${id(4)}';
      insert into market_session_policy values(true,'2026-11-02','sample');
      insert into price_acquisition_state(source,instrument_id,query_kind,target_date)
      values('yahoo_finance','${id(4)}','daily_history','2026-11-02') on conflict do nothing;`;
    const adminFixture = activeListing.replace("'sample'","'listed-v1'")+
      write({...correction,rule_version:"listed-v1",checked_at:"2026-11-02T22:19:00Z"},2);
    const report = JSON.parse(sql(adminFixture+"select market_session_report('2026-11-02');rollback;").split("\n").at(-1)!);
    assert.equal(report.sessions[0].active,true);
    assert.equal(report.sessions[0].history.length,2);
    assert.equal(report.listings[0].symbol,"TEST");
    assert.equal(report.listings[0].manual,false);
    assert.equal(report.listings[0].basisDate,"2026-11-01");
    assert.equal(report.listings[0].canRetry,false);
    assert.doesNotMatch(JSON.stringify(report),/actor|proof|reason|Fixture venue notice/i);
    const dayCommand = {date:"2026-11-02",venue:"NASDAQ",revision:3,reason:"Fixture review"};
    const decision = (action:string,gapRevision=0) => JSON.stringify({...dayCommand,action,
      ...(action==="CLOSED"?{}:{instrumentId:id(4),symbol:"TEST",currency:"USD",gapRevision})});
    const manage = (command:string,apply=true) => {
      const args = "'"+id(1)+"','"+command+"'";
      const preview = "manage_market_session("+args+")";
      return "select "+(apply?"manage_market_session("+args+","+preview+")->>'applied'":preview)+";";
    };
    const confirmDay = manage(decision("CONFIRMED"));
    const exact = (provider:string) => adminFixture+`insert into instrument_prices(instrument_id,price_date,close_price,currency,provider,source_symbol)
      values('${id(4)}','2026-11-02',10,'USD','${provider}','TEST');`;
    assert.equal(sql(exact("Yahoo Finance")+manage(decision("UNSAFE"))+
      "select market_session_report('2026-11-02')#>>'{listings,0,gap}';rollback;").split(/\s+/).join(","),"3,true,UNSAFE");
    assert.equal(sql(exact("manual")+"select market_session_report('2026-11-02')#>>'{listings,0,manual}';rollback;")
      .split(/\s+/).at(-1),"true");
    assert.throws(()=>sql(exact("manual")+confirmDay),/Conflicting listing/);
    assert.throws(()=>sql(adminFixture+manage(decision("RETRY"),false)),/Conflicting listing/);
    assert.throws(()=>sql(adminFixture+manage(decision("CLOSED"),false).replace(id(1),id(3))),/Active administrator/);
    assert.throws(()=>sql(adminFixture+confirmDay+confirmDay),/Gap changed/);
    assert.throws(()=>sql(adminFixture+`select manage_market_session('${id(1)}','${decision("CLOSED")}','{}');`),/Preview changed/);
    assert.equal(sql(adminFixture+confirmDay+manage(decision("REVOKED",1))+manage(decision("CLOSED"))+
      "select market_session_report('2026-11-02')#>>'{sessions,0,status}';rollback;").split(/\s+/).join(","),"3,true,true,true,CLOSED");
    assert.equal(sql(adminFixture+`update price_acquisition_state set status='needs_attention',lease_token=null,lease_expires_at=null
      where instrument_id='${id(4)}' and target_date='2026-11-02';`+manage(decision("RETRY"))+
      "select market_session_report('2026-11-02')#>>'{listings,0,retry}';rollback;").split(/\s+/).join(","),"3,true,pending");
    const liveFixture = activeListing.replace("'sample'","'listed-v1'")+
      write({...initial,rule_version:"listed-v1"},0)+write({...inferred,rule_version:"listed-v1"},1);
    assert.equal(sql(liveFixture+"select market_session_report('2026-12-26')#>>'{outstanding,0,date}';rollback;")
      .split(/\s+/).at(-1),"2026-12-25");
    const actualTrade = (time:string) => `insert into instrument_prices(instrument_id,price_date,close_price,currency,provider,source_symbol,fetched_at)
      values('${id(4)}','2026-12-25',10,'USD','Yahoo Finance','TEST','2026-12-25T${time}:00Z');
      select method from market_session_revisions where session_date='2026-12-25' order by revision desc limit 1;rollback;`;
    assert.equal(sql(liveFixture+actualTrade("21:14")).split(/\s+/).at(-1),"DUAL_SOURCE_INFERRED");
    assert.equal(sql(liveFixture+actualTrade("21:15")).split(/\s+/).at(-1),"VENUE_TRADE");
    const [insertTrade,readDecision] = actualTrade("21:15").split("select method");
    assert.equal(sql(liveFixture.replace("set role service_role;",insertTrade+"set role service_role;")+
      "select method"+readDecision).split(/\s+/).at(-1),"VENUE_TRADE");
    const priorClosure = {...inferred,rule_version:"listed-v1",revision:2,confirmed_at:follow.checkedAt,
      next_open:"2026-12-28",recheck_status:null};
    const retry = await recheckInferred(priorClosure,"2026-12-28","2026-12-28T22:30:00Z",async()=>{throw new Error("offline");});
    assert.equal(retry.recheck_status,"RETRY");
    const overlap = (age:string,checked:string) => async (url:string) => ({
      ok:true,status:200,headers:{get:(key:string)=>key==="age"?age:key==="date"?new Date(checked).toUTCString():null},
      json:async()=>url.includes("yahoo") ? {chart:{result:[{meta:{symbol:"^IXIC",currency:"USD",
        exchangeTimezoneName:"America/New_York",instrumentType:"INDEX",dataGranularity:"1d"},
        timestamp:["24","28"].map(day=>Date.parse("2026-12-"+day+"T15:00Z")/1000),
        indicators:{quote:[{open:[10,11]}]}}]}} : {rc:0,data:{market:100,code:"NDX",klines:["2026-12-24,10,-","2026-12-28,11,-"]}}
    });
    const firstCheck = "2026-12-28T22:30:00Z", secondCheck = "2026-12-28T22:50:00Z";
    const covered = await recheckInferred(priorClosure,"2026-12-28",firstCheck,overlap("0",firstCheck),()=>"coverage");
    assert.equal(covered.recheck_status,"COVERED");
    const afterCoverage = {...priorClosure,...covered,revision:3,confirmed_at:priorClosure.confirmed_at,
      recheck_status:"COVERED" as const};
    for (const checked of [secondCheck,"2026-12-29T22:50:00Z"]) {
      const cached = await recheckInferred(afterCoverage,"2026-12-28",checked,overlap("7",checked),()=>"reused");
      assert.equal(cached.recheck_status,"RETRY");
    }
    const complete = await recheckInferred(afterCoverage,"2026-12-28",secondCheck,overlap("0",secondCheck),()=>"fresh");
    assert.equal(complete.recheck_status,"COMPLETE");
    const nextOpen = write({...proven,session_date:"2026-12-28",rule_version:"listed-v1",
      checked_at:firstCheck,confirmed_at:firstCheck,from_date:"2026-12-24",through_date:"2026-12-28",
      yahoo_dates:["2026-12-28"],eastmoney_dates:["2026-12-24"],predecessor:"2026-12-24"},0);
    assert.equal(sql(liveFixture+nextOpen+write(covered,2)+write(complete,3)+"rollback;").split(/\s+/).join(","),"1,2,1,3,4");
    assert.throws(()=>sql(liveFixture+nextOpen+write({...covered,yahoo_cache:"reused"},2)),/Invalid cache/);
    const corrected = await recheckInferred({...priorClosure,revision:3,attempt:3},"2026-12-28","2026-12-28T22:50:00Z",
      async url=>url.includes("yahoo") ? history(url) :
        {ok:true,status:200,json:async()=>({rc:0,data:{market:100,code:"NDX",klines:["2026-12-25,10,-","2026-12-28,11,-"]}})});
    assert.equal(corrected.status,"OPEN");
    // Scheduled comparisons retain real cache diagnostics and carry no freshness proofs.
    const trialStart = "begin;insert into market_session_policy values(true,'2026-12-25','comparison-v1');";
    const trialTarget = {...target,ruleVersion:"comparison-v1" as const,historyTrial:true,certify:undefined};
    const trialDecision = await compareMarketSession(trialTarget,history);
    applyHistoryTrial(trialDecision);
    assert.deepEqual([trialDecision.status,trialDecision.yahoo_cache,trialDecision.yahoo_proof],["CLOSED","unknown",null]);
    const trialPair = trialStart+write(trialDecision,0);
    assert.throws(()=>sql(trialStart+write({...trialDecision,eastmoney_dates:[],eastmoney_outcome:"empty",
      eastmoney_without_close:[]},0)),/Invalid comparison histories/);
    const tooSoon = "2026-12-25T21:29:59Z";
    assert.throws(()=>sql(trialStart+write({...trialDecision,checked_at:tooSoon,confirmed_at:tooSoon},0)),/Invalid comparison histories/);
    assert.throws(()=>sql("begin;"+write(trialDecision,0)),/not certified/);
    assert.throws(()=>sql(trialStart.replace("comparison-v1","listed-v1")+
      write({...trialDecision,rule_version:"listed-v1"},0)),/not certified/);
    const earlier = {from_date:"2026-12-23",predecessor:"2026-12-23",yahoo_dates:["2026-12-23"],
      eastmoney_dates:["2026-12-23"],yahoo_without_close:[],eastmoney_without_close:[]};
    const concurrent = {...trialDecision,...earlier,session_date:"2026-12-24",through_date:"2026-12-24",
      status:"PENDING",method:"INSUFFICIENT_EVIDENCE",confirmed_at:null};
    assert.throws(()=>sql(trialStart+write(concurrent,0)+write(trialDecision,0)),/Invalid comparison histories/);
    const intervening = write({...concurrent,status:"OPEN",method:"BENCHMARK",confirmed_at:trialDecision.checked_at,
      yahoo_dates:["2026-12-24"]},0);
    assert.throws(()=>sql(trialStart+intervening+write({...trialDecision,...earlier},0)),/Invalid comparison histories/);
    assert.equal(sql(trialPair+"select fund_session_evidence() is null,market_session_report('2026-12-25')#>>'{sessions,0,active}',"+
      "market_session_report('2026-12-25')#>>'{sessions,0,status}',listed_session_rechecks('2026-12-28'),"+
      "market_check_targets('2026-12-25','NASDAQ',null,true);rollback;").split("\n").at(-1),"t|false|CLOSED|[]|[]");
    const outstanding = "select market_session_report('2026-12-29')->'outstanding';rollback;";
    assert.deepEqual(JSON.parse(sql(trialPair+outstanding).split("\n").at(-1)!),[]);
    assert.deepEqual(JSON.parse(sql(trialPair+write({...concurrent,session_date:"2026-12-28",through_date:"2026-12-28",
      checked_at:"2026-12-28T22:30:00Z"},0)+outstanding).split("\n").at(-1)!),
      [{venue:"NASDAQ",date:"2026-12-28",total:1}]);
    const joint = (status:string) => jointSessionStatus(["NZX","NASDAQ"],"2026-12-25",[
      {exchange:"NZX",session_date:"2026-12-25",status:"OPEN"},
      {exchange:"NASDAQ",session_date:"2026-12-25",status}
    ]);
    assert.equal(joint(inferred.status),"CLOSED");
    assert.equal(joint(corrected.status),"OPEN");
    const fundOnly = liveFixture.replace("exchange='NASDAQ',price_source_exchange='NASDAQ'",
      "exchange='LSE',price_source_exchange='LSE'");
    assert.equal(sql(fundOnly+`select count(*) from market_sessions s join market_session_revisions r
      using(exchange,session_date,revision) where s.exchange='NASDAQ' and r.method='DUAL_SOURCE_INFERRED'
      and not exists(select 1 from instruments i where i.active and i.price_update_enabled and
        i.asset_type in ('stock','etf') and coalesce(i.price_source_exchange,i.exchange)=s.exchange);`+
      write(corrected,2)+"rollback;").split(/\s+/).join(","),"1,2,1,3");
    assert.equal(sql(liveFixture+write(retry,2)+`
      insert into price_acquisition_state(source,instrument_id,query_kind,target_date,status)
        values('yahoo_finance','${id(4)}','daily_history','2026-12-25','needs_attention');
      insert into instrument_prices(instrument_id,price_date,close_price,currency,provider,source_symbol)
        values('${id(4)}','2026-12-28',11,'USD','Yahoo Finance','TEST');
      insert into portfolio_snapshot_headers(snapshot_date,usd_to_nzd_rate,usd_to_cny_rate)
        select d,1.6,7 from generate_series(date '2026-12-25',date '2026-12-29',interval '1 day') d;
      `+write(corrected,3)+`
      select status from price_acquisition_state where target_date='2026-12-25';
      select string_agg(is_available::int::text,'' order by snapshot_date) from portfolio_snapshot_headers
        where snapshot_date between '2026-12-25' and '2026-12-29';
      rollback;`).split(/\s+/).join(","),"1,2,3,4,pending,00001");
    const lookup = `select listed_session_evidence('2026-11-02',array['${id(4)}'::uuid])#>>'{days,0,lookup}';`;
    const missing = `update price_acquisition_state set lease_token='${id(777)}',lease_expires_at=now()+interval '1 minute'
      where instrument_id='${id(4)}' and target_date='2026-11-02';
      select complete_listed_acquisition('${id(777)}','unavailable','DATE_NOT_PUBLISHED',0,'[]','TEST','USD','NASDAQ',2);`;
    const review = (action:string,version:number) =>
      `select review_listed_gap('${id(4)}','2026-11-02','${action}',${version},'${id(1)}','Fixture',2,'TEST','NASDAQ','USD');`;
    assert.equal(sql(activeListing+missing+missing+lookup+review("CONFIRMED",1)+lookup+
      review("REVOKED",2)+lookup+"rollback;").split(/\s+/).join(","),"t,t,missing,2,confirmed,3,unknown");
    assert.throws(()=>sql(activeListing+missing+review("CONFIRMED",0)),/Stale gap/);
    for (const stale of [missing.replace("'TEST'","'OLD'"),missing.replace("'NASDAQ',2","'NASDAQ',1")]) {
      assert.equal(sql(activeListing+stale+lookup+"rollback;").split(/\s+/).join(","),"f,unknown");
    }
    assert.equal(sql(activeListing+missing.replace("unavailable","failed").replace("set lease_token=",
      "set transient_attempts=4,daily_attempts=6,last_daily_attempt_at=null,lease_token=")+lookup+"rollback;")
      .split(/\s+/).join(","),"t,exhausted");
    sql("insert into market_session_policy values(true,'2026-11-02','sample');"+
      "insert into instrument_session_gaps values('"+id(4)+"','2026-11-02',1,'NASDAQ',2,'CONFIRMED',now(),'"+id(1)+"','Fixture suspension','TEST','USD','yahoo_finance')");
    const late = {...correction,status:"CLOSED",checked_at:"2026-11-02T22:20:00Z"};
    assert.throws(()=>sql(write({...late,rule_version:"wrong"},2)),/Unexpected session rule/);
    assert.equal(state(),before);
    assert.equal(sql("select max(revision) from market_session_revisions"),"2");
    assert.equal(sql(write(late,2)),"3");
    assert.notEqual(state(),before);
    const changed = state();
    assert.equal(sql(write({...late,checked_at:"2026-11-02T22:21:00Z"},3)),"4");
    assert.equal(state(),changed);
    assert.equal(sql(write({...sample,session_date:"2026-10-31"},0)),"1");
    assert.equal(state(),changed);
    sql(`insert into investment_accounts(id,name,account_type,purpose,base_currency) values('${id(801)}','Bank','bank','daily_expense','NZD');
      insert into instruments(id,symbol,short_name,name,market_region,exchange,currency,asset_type)
      values('${id(802)}','NZDC','Cash','Cash','NZ','CASH','NZD','cash');
      insert into transactions(account_id,instrument_id,transaction_type,trade_date,gross_amount,currency)
      values('${id(801)}','${id(802)}','opening_balance','2026-12-01',20000,'NZD'),
            ('${id(801)}','${id(3)}','opening_balance','2026-12-01',1,'USD');`);
    assert.throws(()=>sql(`update investment_accounts set purpose='investment' where id='${id(801)}'`));
    assert.throws(()=>sql(`insert into transactions(account_id,instrument_id,transaction_type,trade_date,gross_amount,currency)
      values('${id(2)}','${id(802)}','deposit','2026-12-01',50,'NZD')`));
    assert.throws(()=>sql(`insert into transactions(account_id,instrument_id,transaction_type,trade_date,quantity,gross_amount,currency)
      values('${id(801)}','${id(4)}','opening_position','2026-12-01',1,50,'USD')`));
    sql(`insert into investment_accounts(id,name,account_type,base_currency) values('${id(890)}','Second bank','bank','NZD')`);
    assert.equal(sql(`select purpose from investment_accounts where id='${id(890)}'`),"daily_expense");
    const attempt=`insert into transactions(account_id,instrument_id,transaction_type,trade_date,gross_amount,currency)
      values('${id(890)}','${id(802)}','opening_balance','2026-12-03',42,'NZD')`;
    const openingRace=await Promise.allSettled([asyncSql(attempt),asyncSql(attempt)]);
    assert.equal(openingRace.filter(result=>result.status==="fulfilled").length,1);
    const movement = {id:id(805),kind:"transfer",version:1,tradeDate:"2026-12-02",createdAt:"2026-12-02T00:00:00Z",
      amount:"300",fee:"3",receipt:"300",sourceAccountId:id(2),destinationAccountId:id(801),sourceCurrency:"USD",destinationCurrency:"USD",rate:"1"} as const;
    const fingerprint=createHash("sha256").update(movementIntentJson(movement)).digest("hex");
    const legs = ["debit","credit","fee"].map((movementRole,i) => ({movementRole,id:id(810+i),accountId:i===1?id(801):id(2),
      instrumentId:id(3),currency:"USD",transactionType:["withdrawal","deposit","fee"][i],grossAmount:i===2?null:"300",fee:i===2?"3":"0"}));
    const writePair = (rows=legs, snapshots="[]",op="create") => `select write_cash_movement('${op}','${id(1)}',get_ledger_write_revision(),1,
      '${JSON.stringify(movement)}','${JSON.stringify(rows)}','${snapshots}','${id(820)}','${fingerprint}')`;
    assert.throws(()=>sql(writePair(legs.slice(0,1))),/Incomplete cash movement/);
    assert.throws(()=>sql(writePair(legs,"[{}]")));
    assert.equal(sql("select count(*) from cash_movements"),"0");
    const retryResults=await Promise.all([asyncSql(writePair()),asyncSql(writePair())]);
    assert.equal(retryResults[0],retryResults[1]);
    assert.throws(()=>sql(writePair(legs,"[]","delete").replace("revision(),1","revision(),2")));
    assert.throws(()=>sql(writePair(legs,"[]","delete").replace("get_ledger_write_revision()","'stale'")));
    assert.throws(()=>sql(`update instruments set currency='GBP' where id='${id(3)}'`));
    const duplicate=`insert into transactions(account_id,instrument_id,transaction_type,trade_date,gross_amount,currency)
      values('${id(801)}','${id(802)}','opening_balance','2026-12-03',1,'NZD')`;
    assert.throws(()=>sql(duplicate),/duplicate key/);
    assert.equal(sql("select has_function_privilege('authenticated','write_cash_movement(text,uuid,text,int,jsonb,jsonb,jsonb,uuid,text)','execute')"),"f");
    assert.throws(()=>sql(`update investment_accounts set base_currency='NZD' where id='${id(2)}'`));
    assert.throws(()=>sql(`delete from transactions where movement_role='debit'`));
    const note=writePair(legs,"[]","note").replace('"version":1','"version":2,"notes":"changed"');
    const legAudit=sql("select jsonb_agg(to_jsonb(t) order by id) from transactions t where movement_id is not null");
    sql(note);
    assert.equal(sql("select jsonb_agg(to_jsonb(t) order by id) from transactions t where movement_id is not null"),legAudit);
    assert.throws(()=>sql(note));
    sql(writePair(legs,"[]","delete").replace("revision(),1","revision(),2"));
    assert.equal(JSON.parse(sql(writePair())).id,movement.id);
    assert.equal(sql("select count(*) from cash_movements"),"0");
    sql(writePair().replace(id(820),id(821)).replace(id(805),id(806)));
    const exported = JSON.parse(sql('select export_ledger_backup()'));
    assert.equal(exported._market_sessions,"revisions-v1");
    assert.equal(exported.market_session_revisions.length,6);
    assert.deepEqual(exported.market_session_revisions[0].eastmoney_without_close,["2026-12-24"]);
    assert.equal(exported.market_session_revisions[0].legacy_status,"OPEN");
    assert.equal(exported.market_session_revisions[0].legacy_calendar_version,comparison.legacy_calendar_version);
    assert.equal(exported.market_sessions.length,3);
    assert.equal(exported._kernel_anchor_schema,'independent-actual-v1');
    assert.equal(exported._kernel_nta_mapping,'same-date-v2');
    assert(exported.price_acquisition_state.every((row: Record<string,unknown>) => row.lease_token === null && row.lease_expires_at === null),'Ephemeral leases are excluded from recovery');
    for(const table of RESTORE_ORDER) assert(exported[table].length > 0,table+' fixture must be nonempty');
    const bundle = createLedgerBackupObject({environment:'synthetic',generatedAt:'2026-10-31T00:00:00Z',rows:normalizeLedgerBackupRows(exported)});
    const decoded = JSON.parse(gunzipSync(bundle.body).toString('utf8')) as LedgerBackupPayload;
    const badReceipt=structuredClone(decoded.tables);
    (badReceipt.cash_movement_requests[0] as {fingerprint:string}).fingerprint="0".repeat(64);
    assert.throws(()=>createLedgerBackupObject({environment:"synthetic",generatedAt:"2026-12-28T00:00:00Z",rows:badReceipt}),/movement receipt/);
    const orphan=structuredClone(decoded.tables);
    orphan.transactions=orphan.transactions.filter(t=>(t as {movement_role:string}).movement_role!=="credit");
    assert.throws(()=>createLedgerBackupObject({environment:"synthetic",generatedAt:"2026-12-28T00:00:00Z",rows:orphan}),/movement group/);
    const broken = structuredClone(decoded.tables);
    (broken.market_sessions[2] as {revision:number}).revision = 1;
    assert.throws(()=>createLedgerBackupObject({environment:"synthetic",generatedAt:"2026-12-01T00:00:00Z",rows:broken}),/session revision chain/);
    for (const field of ["actor_id","instrument_id"]) {
      const orphan = structuredClone(decoded.tables);
      (orphan.instrument_session_gaps[0] as Record<string,unknown>)[field]=id(999);
      assert.throws(()=>createLedgerBackupObject({environment:"synthetic",generatedAt:"2026-12-01T00:00:00Z",rows:orphan}),/session revision chain/);
    }
    const corrupt = structuredClone(decoded); corrupt.manifest.payloadChecksumSha256 = "bad";
    assert.throws(()=>prepareLedgerRestoreRows(corrupt), /checksum/);
    const backupPath = join(temporary,"fixture.json.gz"), normalizedPath = join(temporary,"normalized.json");
    writeFileSync(backupPath,bundle.body);
    execFileSync(process.execPath,[resolve("node_modules/tsx/dist/cli.mjs"),"scripts/restore-backup-dry-run.ts","--file",backupPath,"--output-tables",normalizedPath],{windowsHide:true,stdio:"pipe"});
    const restored = prepareLedgerRestoreRows(decoded);
    assert.deepEqual(JSON.parse(readFileSync(normalizedPath,"utf8")),restored);
    const literal = (v: unknown) => "'"+JSON.stringify(v).replace(/'/g,"''")+"'::jsonb";
    const tables = RESTORE_ORDER.join(',');
    targetSql('truncate '+tables+' cascade');

    const inserts = RESTORE_ORDER.map(table => `insert into public.${table} select * from jsonb_populate_recordset(null::public.${table},${literal(restored[table])}) ${table==="resource_revisions" ? "on conflict(scope_key) do update set revision=excluded.revision" : table==="account_access_policies" ? "on conflict(user_id) do update set mode=excluded.mode,revision=excluded.revision" : ""};`).join('\n');
    const withoutUsers = inserts.replace(/insert into public.app_users[^\n]+/, '');
    assert.throws(()=>targetSql('begin; set constraints all deferred;'+withoutUsers+' commit;'), /foreign key/);
    assert.equal(targetSql('select count(*) from profiles'),'0');
    // A failure near the end must roll back the entire load.
    assert.throws(()=>targetSql('begin; set constraints all deferred;'+inserts+' select 1/0; commit;'), /division by zero/);
    for(const table of RESTORE_ORDER) assert.equal(targetSql('select count(*) from '+table),'0',table+' must roll back');
    assert.equal(targetSql('select count(*) from transactions'),'0');
    targetSql('begin; set constraints all deferred;'+inserts+' commit;');
    const revisionRestore=inserts.split("\n").find(statement=>statement.startsWith("insert into public.resource_revisions "));
    assert(revisionRestore);
    assert.equal(targetSql('begin; update resource_revisions set revision=0 where scope_key=\'investment_groups\';'+revisionRestore+"select revision::text from resource_revisions where scope_key='investment_groups';rollback;"),'9007199254740993','Default-row conflict restores exact revision');
    assert.equal(targetSql("select count(*) from pg_constraint where confrelid='auth.users'::regclass and connamespace='public'::regnamespace"),'0');
    for(const role of ['anon','authenticated']) {
      assert.equal(targetSql(`select has_table_privilege('${role}','public.profiles','select')`),'f');
      assert.equal(targetSql(`select has_function_privilege('${role}','export_ledger_backup(uuid)','execute')`),'f');
    }
    assert.equal(targetSql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc like '%auth.users%'"),'0');
    assert.equal(targetSql(`select active from instruments where id='${id(4)}'`), 'f');
    const after = JSON.parse(targetSql('select export_ledger_backup()'));
    for(const table of RESTORE_ORDER) assert.deepEqual(after[table],exported[table],table+' differs after restore');
    assert.equal(targetSql(`select count(*) from transactions where linked_transaction_id='${id(6)}'`),'1');
    assert.equal(targetSql('select count(*) from kernel_nta_refresh_state where pending_snapshot_from is not null'),'1');
    assert.equal(targetSql("select has_function_privilege('authenticated','export_ledger_backup(uuid)','execute')"),'f');
    assert.equal(targetSql("select has_function_privilege('service_role','export_ledger_backup(uuid)','execute')"),'t');
    assert.equal(targetSql('select count(*) from kernel_price_anchors where derived_from_anchor_id is not null'),'2');
    assert.equal(targetSql(`select sum(case when transaction_type='withdrawal' then -gross_amount else gross_amount end)::text from transactions where instrument_id='${id(3)}'`),'12345678901215.123456');
    assert.equal(targetSql(`select sum(quantity)::text from transactions where instrument_id='${id(4)}'`),'2.0000000000');
    assert.equal(targetSql("select sum(market_value_usd)::text from portfolio_account_snapshots where snapshot_date='2026-10-02'"),exported.portfolio_account_snapshots.find((a:Record<string,unknown>)=>a.snapshot_date==='2026-10-02').market_value_usd??'');
    console.log('Current-format full-table restore passed: '+RESTORE_ORDER.length+' tables, '+migrations.length+' real migrations, version '+decoded.manifest.version+', exact data equality, linked cash, pending state, application identity dependencies, privileges and late-failure rollback.');

  } finally {
    if(started) execFileSync(exe('pg_ctl'),['-D',data,'-m','immediate','-w','stop'],{windowsHide:true,stdio:'ignore'});
    assert(temporary.startsWith(tmpdir()+sep)); rmSync(temporary,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});

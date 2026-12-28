-- No seed, writer activation or historical conversion. A missing policy means comparison only.
create table public.market_session_policy (
  id boolean primary key default true check (id),
  effective_from date not null check (isfinite(effective_from)),
  rule_version text not null check (length(rule_version) between 1 and 64)
);

create table public.market_session_revisions (
  exchange text not null check (exchange in ('NASDAQ','NYSE_ARCA','LSE','NZX','SSE','SZSE')),
  session_date date not null,
  revision integer not null check (revision > 0),
  primary key(exchange,session_date,revision),
  rule_version text not null check (length(rule_version) between 1 and 64),
  status text not null check (status in ('OPEN','CLOSED','PENDING','ERROR')),
  method text not null,
  recheck_status text check (recheck_status is null or recheck_status in ('RETRY','COVERED','COMPLETE') and method='DUAL_SOURCE_INFERRED'),
  legacy_calendar_version text,
  yahoo_cache text check (yahoo_cache in ('unknown','reused','age_zero','revalidation_required')),
  eastmoney_cache text check (eastmoney_cache in ('unknown','reused','age_zero','revalidation_required')),
  yahoo_proof text check (yahoo_proof ~ '^[a-zA-Z0-9_-]{1,96}$'),
  eastmoney_proof text check (eastmoney_proof ~ '^[a-zA-Z0-9_-]{1,96}$'),
  legacy_status text check (legacy_status in ('OPEN','CLOSED','UNKNOWN')),
  check (rule_version<>'comparison-v1' or (legacy_status is not null and legacy_calendar_version is not null
    and length(legacy_calendar_version) between 1 and 64 and method not in ('REVIEWED','VENUE_TRADE'))),
  checked_at timestamptz not null check (isfinite(checked_at)),
  confirmed_at timestamptz,
  next_check_at timestamptz,
  predecessor date,
  from_date date not null,
  through_date date not null,
  yahoo_symbol text not null,
  eastmoney_symbol text not null,
  yahoo_outcome text not null check (yahoo_outcome in ('bars','empty','invalid','unavailable','skipped')),
  eastmoney_outcome text not null check (eastmoney_outcome in ('bars','empty','invalid','unavailable','skipped')),
  yahoo_dates date[] not null,
  eastmoney_dates date[] not null,
  yahoo_without_close date[] not null check (yahoo_without_close <@ yahoo_dates),
  eastmoney_without_close date[] not null check (eastmoney_without_close <@ eastmoney_dates),
  attempt integer not null check (attempt > 0),
  actor_id uuid references public.app_users(id),
  reason text,
  check ((exchange,yahoo_symbol,eastmoney_symbol) in (
    ('NASDAQ','^IXIC','100.NDX'),('NYSE_ARCA','^GSPC','100.SPX'),('LSE','^FTSE','100.FTSE'),
    ('NZX','^NZ50','100.NZ50'),('SSE','000001.SS','1.000001'),('SZSE','399001.SZ','0.399001'))),
  check (isfinite(from_date) and isfinite(through_date)),
  check (isfinite(session_date) and session_date between from_date and through_date and through_date-from_date between 0 and 92),
  check (predecessor is null or (predecessor >= from_date and predecessor < session_date)),
  check (array_position(yahoo_dates,null) is null and array_position(eastmoney_dates,null) is null
    and from_date <= all(yahoo_dates) and through_date >= all(yahoo_dates)
    and from_date <= all(eastmoney_dates) and through_date >= all(eastmoney_dates)),
  check ((yahoo_outcome='bars')=(cardinality(yahoo_dates)>0) and
         (eastmoney_outcome='bars')=(cardinality(eastmoney_dates)>0)),
  check ((status in ('OPEN','CLOSED'))=(confirmed_at is not null)),
  check (confirmed_at is null or (isfinite(confirmed_at) and confirmed_at <= checked_at)),
  check (next_check_at is null or (isfinite(next_check_at) and next_check_at > checked_at)),
  check (method<>'WEEKEND' or (session_date<>all(yahoo_dates) and session_date<>all(eastmoney_dates))),
  check (method<>'BENCHMARK' or extract(isodow from session_date)<6),
  check (case when method='REVIEWED' then actor_id is not null and reason is not null and length(trim(reason)) between 1 and 500
              else actor_id is null and reason is null end),
  check (method='REVIEWED' and status in ('OPEN','CLOSED')
    or status='OPEN' and method in ('BENCHMARK','VENUE_TRADE')
    or status='CLOSED' and method in ('WEEKEND','DUAL_SOURCE_INFERRED')
    or status='PENDING' and method in ('INSUFFICIENT_EVIDENCE','VENUE_CONTROL_REQUIRED')
    or status='ERROR' and method in ('UNAVAILABLE','INVALID_HISTORY','CONFLICT')),
  check (method<>'BENCHMARK' or session_date=any(yahoo_dates) or session_date=any(eastmoney_dates)),
  check (method<>'WEEKEND' or extract(isodow from session_date) >= 6),
  check (method<>'DUAL_SOURCE_INFERRED' or (predecessor is not null and
    (recheck_status is not null or (predecessor=any(yahoo_dates) and predecessor=any(eastmoney_dates)))
    and session_date<>all(yahoo_dates) and session_date<>all(eastmoney_dates)))
);

-- The pointer and its immutable record share a composite key.
create table public.market_sessions (
  exchange text not null, session_date date not null, revision integer not null,
  primary key(exchange,session_date),
  foreign key(exchange,session_date,revision) references public.market_session_revisions
);

create table public.instrument_session_gaps (
  instrument_id uuid not null references public.instruments(id),
  session_date date not null,
  revision integer not null check (revision>0),
  primary key(instrument_id,session_date,revision),
  exchange text not null,
  session_revision integer not null,
  foreign key(exchange,session_date,session_revision) references public.market_session_revisions,
  state text not null check (state in ('PRESUMED','UNAVAILABLE','CONFIRMED','REVOKED','UNSAFE','RESOLVED')),
  recorded_at timestamptz not null,
  actor_id uuid references public.app_users(id),
  reason text,
  source_symbol text not null,
  currency text not null,
  source text not null,
  check (case when state in ('CONFIRMED','REVOKED','UNSAFE') then actor_id is not null and reason is not null
    and length(trim(reason)) between 1 and 500 else actor_id is null and reason is null end)
);

alter table public.market_session_policy enable row level security;
alter table public.market_sessions enable row level security;
alter table public.market_session_revisions enable row level security;
alter table public.instrument_session_gaps enable row level security;
revoke all on public.market_session_policy,public.market_sessions,public.market_session_revisions,public.instrument_session_gaps
  from public,anon,authenticated,service_role;
grant select on public.market_session_policy,public.market_sessions,public.market_session_revisions,public.instrument_session_gaps to service_role;

-- Price changes affect the next observed return as well as intervening carries.
-- Reuse dated pending work without advancing a different repair's cursor.
create function public.queue_listed_repair(listing uuid, affected date) returns void
language plpgsql security definer set search_path='' as $$
declare boundary date;
begin
  select min(p.price_date) into boundary from public.instrument_prices p join public.instruments i on i.id=p.instrument_id
    where p.instrument_id=listing and p.price_date>affected and p.currency=i.currency
      and not p.is_adjusted and not p.is_estimated and p.close_price>0
      and p.source_symbol=i.price_source_symbol
      and p.provider=case i.price_source when 'eastmoney' then 'Eastmoney' else 'Yahoo Finance' end;
  update public.snapshot_repair_state set token=token+1,updated_at=now() where id;
  if not found then raise exception 'Missing snapshot repair state'; end if;
  update public.portfolio_snapshot_headers set is_available=false
    where snapshot_date>=affected and (boundary is null or snapshot_date<=boundary);
  insert into public.snapshot_pending_dates(snapshot_date)
    select snapshot_date from public.portfolio_snapshot_headers
    where snapshot_date>=affected and (boundary is null or snapshot_date<=boundary)
    on conflict(snapshot_date) do update set next_attempt_at=now();
  update public.snapshot_pending_dates set next_attempt_at=now()
    where snapshot_date>=affected and (boundary is null or snapshot_date<=boundary);
end;
$$;
revoke all on function public.queue_listed_repair(uuid,date) from public,anon,authenticated,service_role;

create or replace function public.invalidate_snapshot_inputs() returns trigger
language plpgsql security definer set search_path='' as $$
declare affected date; before_date date; after_date date; listing uuid;
begin
  if tg_op='UPDATE' and (to_jsonb(old)-'fetched_at'-'updated_at')=(to_jsonb(new)-'fetched_at'-'updated_at') then return new; end if;
  if tg_op<>'INSERT' then before_date := (to_jsonb(old)->>tg_argv[0])::date; end if;
  if tg_op<>'DELETE' then after_date := (to_jsonb(new)->>tg_argv[0])::date; end if;
  affected := least(before_date,after_date);
  if tg_table_name='instrument_prices' and exists(select 1 from public.market_session_policy
      where effective_from<=affected and rule_version<>'comparison-v1') then
    listing := coalesce(new.instrument_id,old.instrument_id);
    if (tg_op<>'UPDATE' or (before_date=after_date and new.instrument_id=old.instrument_id))
      and exists(select 1 from public.instruments i where i.id=listing and i.active and i.price_update_enabled
        and i.asset_type in ('stock','etf') and i.price_source in ('yahoo_finance','eastmoney')
        and coalesce(i.price_source_exchange,i.exchange) in ('NASDAQ','NYSE_ARCA','LSE','NZX','SSE','SZSE')) then
      perform public.queue_listed_repair(listing,affected);
      return null;
    end if;
  end if;
  update public.snapshot_repair_state set from_date=least(from_date,affected),token=token+1,updated_at=now() where id;
  update public.portfolio_snapshot_headers set is_available=false where snapshot_date>=affected;
  update public.snapshot_pending_dates set next_attempt_at=now() where snapshot_date>=affected;
  return null;
end;
$$;

-- Use the existing publication lock. Evidence revisions do not change financial revisions in comparison mode.
create function public.record_market_session(observation jsonb, expected_revision integer) returns integer
language plpgsql security definer set search_path='' as $$
declare
  item public.market_session_revisions;
  prior public.market_session_revisions;
  policy public.market_session_policy;
  cutoff timestamptz;
begin
  item := jsonb_populate_record(null::public.market_session_revisions,observation);
  perform 1 from public.ledger_write_state where id for update;
  if not found then raise exception 'Missing publication lock'; end if;
  select r.* into prior from public.market_sessions s join public.market_session_revisions r using(exchange,session_date,revision)
    where s.exchange=item.exchange and s.session_date=item.session_date;
  if expected_revision is distinct from coalesce(prior.revision,0) or item.checked_at < prior.checked_at then
    raise exception 'Stale market session' using errcode='40001';
  end if;
  item.revision := expected_revision + 1;
  cutoff := ((item.session_date + case item.exchange
      when 'LSE' then time '16:45' when 'NZX' then time '17:15'
      when 'SSE' then time '15:10' when 'SZSE' then time '15:10' else time '16:15' end)
      at time zone (case item.exchange when 'LSE' then 'Europe/London' when 'NZX' then 'Pacific/Auckland'
      when 'SSE' then 'Asia/Shanghai' when 'SZSE' then 'Asia/Shanghai' else 'America/New_York' end));
  if least(item.checked_at,item.confirmed_at) < cutoff then
    raise exception 'Incomplete session window';
  end if;
  -- A trade may have committed before the session pointer existed.
  if item.method='DUAL_SOURCE_INFERRED' and item.rule_version='listed-v1' and exists(
    select 1 from public.instrument_prices p join public.instruments i on i.id=p.instrument_id
      where p.price_date=item.session_date and p.fetched_at>=cutoff and p.close_price>0
        and not p.is_adjusted and not p.is_estimated and i.active and i.price_update_enabled
        and i.asset_type in ('stock','etf') and coalesce(i.price_source_exchange,i.exchange)=item.exchange
        and p.currency=i.currency and p.source_symbol=i.price_source_symbol
        and p.provider=case i.price_source when 'yahoo_finance' then 'Yahoo Finance' when 'eastmoney' then 'Eastmoney' end
  ) then
    item.method := 'VENUE_TRADE';
    item.status := 'OPEN';
    item.confirmed_at := item.checked_at;
    item.recheck_status := null;
    item.next_check_at := null;
    item.yahoo_proof := null;
    item.eastmoney_proof := null;
  end if;
  if item.status='CLOSED' and (
      exists(select 1 from public.market_session_revisions r where r.exchange=item.exchange
        and r.session_date=item.session_date and r.method='VENUE_TRADE')
      or (not (item.exchange='NYSE_ARCA' and item.method='REVIEWED') and (
        item.session_date=any(item.yahoo_dates) or item.session_date=any(item.eastmoney_dates)
        or exists(select 1 from public.market_session_revisions r where r.exchange=item.exchange
          and r.session_date=item.session_date and r.method='BENCHMARK')))) then
    raise exception 'Conflicting trading evidence requires review';
  end if;
  if prior.status='OPEN' and prior.rule_version=item.rule_version and prior.method<>'REVIEWED' and item.status in ('PENDING','ERROR')
     and not (prior.exchange='NYSE_ARCA' and prior.method='BENCHMARK' and item.method='VENUE_CONTROL_REQUIRED') then
    raise exception 'Verified trading evidence cannot be downgraded';
  end if;
  if item.method='REVIEWED' then
    perform 1 from public.user_roles where user_id=item.actor_id and role='admin' and is_active for share;
    if not found then raise exception 'Active administrator required' using errcode='42501'; end if;
  elsif prior.method='REVIEWED' then
    raise exception 'Reviewed decision requires explicit correction';
  end if;
  if (to_jsonb(item)-'revision')=(to_jsonb(prior)-'revision') then return prior.revision; end if;
  if item.yahoo_proof is not null or item.eastmoney_proof is not null then
    if (item.yahoo_proof is not null and coalesce(item.yahoo_cache,'unknown') not in ('age_zero','revalidation_required'))
      or (item.eastmoney_proof is not null and coalesce(item.eastmoney_cache,'unknown') not in ('age_zero','revalidation_required')) then
      raise exception 'Invalid cache evidence';
    end if;
    if item.predecessor is null or
       (item.yahoo_proof is not null and (item.predecessor<>all(item.yahoo_dates) or (item.recheck_status is null and item.predecessor<any(item.yahoo_dates)))) or
       (item.eastmoney_proof is not null and (item.predecessor<>all(item.eastmoney_dates) or (item.recheck_status is null and item.predecessor<any(item.eastmoney_dates)))) then
      raise exception 'Invalid source predecessor';
    end if;
  end if;
  if item.recheck_status is not null then
    if prior.method is distinct from 'DUAL_SOURCE_INFERRED' or item.rule_version<>prior.rule_version
       or item.predecessor is distinct from prior.predecessor or item.confirmed_at is distinct from prior.confirmed_at
       or item.attempt<=prior.attempt or item.checked_at<prior.checked_at+interval '15 minutes'
       or item.recheck_status='COMPLETE' and prior.recheck_status is distinct from 'COVERED'
       or item.recheck_status in ('COVERED','COMPLETE') and
          (item.yahoo_proof is null or item.eastmoney_proof is null
          or exists(select 1 from public.market_session_revisions h where h.exchange=item.exchange
            and h.session_date=item.session_date and (h.yahoo_proof=item.yahoo_proof or h.eastmoney_proof=item.eastmoney_proof))
          or not exists(select 1 from public.market_sessions s join public.market_session_revisions r
            using(exchange,session_date,revision) where s.exchange=item.exchange and s.session_date>item.session_date
              and r.status='OPEN' and r.rule_version=item.rule_version and s.session_date=any(item.yahoo_dates)
              and s.session_date=any(item.eastmoney_dates))) then raise exception 'Invalid session recheck'; end if;
  elsif item.method='DUAL_SOURCE_INFERRED' and (
    item.rule_version not in ('comparison-v1','listed-v1') or prior.method is null or prior.method not in ('INSUFFICIENT_EVIDENCE','DUAL_SOURCE_INFERRED')
    or item.attempt<=prior.attempt or item.checked_at<prior.next_check_at
    or item.checked_at<((item.session_date+time '22:30') at time zone 'UTC')
    or prior.rule_version is distinct from item.rule_version or prior.predecessor is distinct from item.predecessor
    or prior.yahoo_proof is null or prior.eastmoney_proof is null or item.yahoo_proof is null or item.eastmoney_proof is null
    or prior.yahoo_proof=item.yahoo_proof or prior.eastmoney_proof=item.eastmoney_proof
    or extract(isodow from item.session_date)>5 or item.checked_at-prior.checked_at<interval '15 minutes'
    or item.confirmed_at is distinct from item.checked_at
    or prior.checked_at < ((item.session_date + case item.exchange
      when 'LSE' then time '17:00' when 'NZX' then time '17:30'
      when 'SSE' then time '15:30' when 'SZSE' then time '15:30' else time '16:30' end)
      at time zone (case item.exchange when 'LSE' then 'Europe/London' when 'NZX' then 'Pacific/Auckland'
      when 'SSE' then 'Asia/Shanghai' when 'SZSE' then 'Asia/Shanghai' else 'America/New_York' end))
  ) then raise exception 'Independent observations not certified'; end if;
  if prior.rule_version=item.rule_version and prior.method='DUAL_SOURCE_INFERRED' and item.method='INSUFFICIENT_EVIDENCE' then
    return prior.revision;
  end if;
  if item.checked_at=prior.checked_at then raise exception 'Conflicting observation time'; end if;
  insert into public.market_session_revisions select item.*;
  insert into public.market_sessions values(item.exchange,item.session_date,item.revision)
    on conflict(exchange,session_date) do update set revision=excluded.revision;
  select * into policy from public.market_session_policy where id;
  if policy.rule_version='comparison-v1' and item.rule_version<>'comparison-v1' then
    raise exception 'Unexpected session rule';
  end if;
  if policy.rule_version<>'comparison-v1' and item.session_date>=policy.effective_from then
    if item.rule_version='comparison-v1' then raise exception 'Comparison cannot publish'; end if;
    if item.rule_version<>policy.rule_version then raise exception 'Unexpected session rule'; end if;
    if (prior.status,prior.method,prior.rule_version) is distinct from (item.status,item.method,item.rule_version) then
      update public.ledger_write_state set revision=revision+1 where id;
      perform public.queue_listed_repair(i.id,item.session_date) from public.instruments i
        where i.active and i.price_update_enabled and i.asset_type in ('stock','etf')
          and coalesce(i.price_source_exchange,i.exchange)=item.exchange;
      if prior.status='CLOSED' and item.status<>'CLOSED' then
        update public.price_acquisition_state a set status='pending',next_attempt_at=now(),
          daily_attempts=0,transient_attempts=0,updated_at=now()
          from public.instruments i where i.id=a.instrument_id and i.active and i.price_update_enabled
            and coalesce(i.price_source_exchange,i.exchange)=item.exchange and i.asset_type in ('stock','etf')
            and a.source=i.price_source and a.target_date=item.session_date and a.query_kind='daily_history'
            and a.lease_token is null and not exists(select 1 from public.instrument_prices p
              where p.instrument_id=i.id and p.price_date=a.target_date and p.currency=i.currency
                and p.source_symbol=i.price_source_symbol and not p.is_estimated and not p.is_adjusted)
            and coalesce((select g.state from public.instrument_session_gaps g where g.instrument_id=i.id
              and g.session_date=a.target_date order by revision desc limit 1),'')<>'CONFIRMED';
      end if;
    end if;
  end if;
  return item.revision;
end;
$$;
revoke all on function public.record_market_session(jsonb,integer) from public,anon,authenticated;
grant execute on function public.record_market_session(jsonb,integer) to service_role;

-- A verified listing trade can reverse inference even when benchmark history lags.
-- Reviewed closures keep their competing observation for explicit conflict review.
create function public.reopen_inferred_session() returns trigger
language plpgsql security definer set search_path='' as $$
declare prior public.market_session_revisions; observed timestamptz;
begin
  if new.is_adjusted or new.is_estimated or new.close_price<=0 or new.fetched_at is null
    or not exists(select 1 from public.market_session_policy p where p.effective_from<=new.price_date
      and p.rule_version='listed-v1') then return null; end if;
  perform 1 from public.ledger_write_state where id for update;
  select r.* into prior from public.market_sessions s join public.market_session_revisions r
    using(exchange,session_date,revision) join public.instruments i on coalesce(i.price_source_exchange,i.exchange)=s.exchange
    where i.id=new.instrument_id and i.active and i.price_update_enabled and i.asset_type in ('stock','etf')
      and r.session_date=new.price_date and r.method='DUAL_SOURCE_INFERRED' and r.rule_version='listed-v1'
      and i.currency=new.currency and i.price_source_symbol=new.source_symbol
      and new.provider=case i.price_source when 'yahoo_finance' then 'Yahoo Finance' when 'eastmoney' then 'Eastmoney' end;
  if not found or new.fetched_at < ((new.price_date + case prior.exchange
      when 'LSE' then time '16:45' when 'NZX' then time '17:15'
      when 'SSE' then time '15:10' when 'SZSE' then time '15:10' else time '16:15' end)
      at time zone (case prior.exchange when 'LSE' then 'Europe/London' when 'NZX' then 'Pacific/Auckland'
      when 'SSE' then 'Asia/Shanghai' when 'SZSE' then 'Asia/Shanghai' else 'America/New_York' end)) then return null; end if;
  observed := greatest(clock_timestamp(),new.fetched_at,prior.checked_at+interval '1 microsecond');
  perform public.record_market_session(to_jsonb(prior)||jsonb_build_object(
    'status','OPEN','method','VENUE_TRADE','checked_at',observed,'confirmed_at',observed,
    'attempt',prior.attempt+1,'next_check_at',null,'recheck_status',null,'yahoo_proof',null,'eastmoney_proof',null),
    prior.revision);
  return null;
end;
$$;
revoke all on function public.reopen_inferred_session() from public,anon,authenticated,service_role;
create trigger reopen_inferred_session after insert or update on public.instrument_prices
  for each row execute function public.reopen_inferred_session();

-- Independent of holdings and security work. Retain failed windows across bounded maintenance runs.
create function public.listed_session_rechecks(through_day date) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(q),'[]'::jsonb) from (
    select r.*, (select min(o.session_date) from public.market_sessions m join public.market_session_revisions o
      using(exchange,session_date,revision) where o.exchange=r.exchange and o.rule_version=r.rule_version
      and o.session_date>r.session_date and o.session_date<=through_day and o.status='OPEN') as next_open
    from public.market_sessions s join public.market_session_revisions r using(exchange,session_date,revision)
    join public.market_session_policy p on p.rule_version=r.rule_version and p.effective_from<=r.session_date
    where r.rule_version='listed-v1' and r.method='DUAL_SOURCE_INFERRED' and r.session_date<=through_day
      and r.recheck_status is distinct from 'COMPLETE' and r.checked_at<=now()-interval '15 minutes'
      and coalesce(r.next_check_at,r.checked_at)<=now()
    order by r.checked_at,r.exchange,r.session_date limit 12
  ) q;
$$;
revoke all on function public.listed_session_rechecks(date) from public,anon,authenticated;
grant execute on function public.listed_session_rechecks(date) to service_role;

-- All gap decisions run under the same lock as price completion and publication.
create function public.record_listed_gap(
  listing uuid, day_date date, decision text, expected_gap integer,
  reviewer uuid default null, explanation text default null
) returns integer language plpgsql security definer set search_path='' as $$
declare
  item public.instruments;
  session_row public.market_session_revisions;
  prior public.instrument_session_gaps;
  version integer;
begin
  perform 1 from public.ledger_write_state where id for update;
  if not found then raise exception 'Missing publication lock'; end if;
  select * into item from public.instruments where id=listing and active and price_update_enabled
    and asset_type in ('stock','etf') and price_source_symbol is not null;
  select r.* into session_row from public.market_sessions s join public.market_session_revisions r
    using(exchange,session_date,revision) join public.market_session_policy p on p.rule_version=r.rule_version
    where s.exchange=coalesce(item.price_source_exchange,item.exchange) and s.session_date=day_date
      and day_date>=p.effective_from and r.rule_version<>'comparison-v1'
      and item.price_source=case when s.exchange in ('SSE','SZSE') then 'eastmoney' else 'yahoo_finance' end;
  if not found or (session_row.status<>'OPEN' and decision not in ('UNSAFE','REVOKED')) then
    if reviewer is not null then raise exception 'Invalid listing session'; end if;
    return null;
  end if;
  select * into prior from public.instrument_session_gaps where instrument_id=listing and session_date=day_date
    order by revision desc limit 1;
  version := coalesce(prior.revision,0);
  if decision in ('CONFIRMED','REVOKED','UNSAFE') then
    perform 1 from public.user_roles where user_id=reviewer and role='admin' and is_active for share;
    if not found then raise exception 'Active administrator required' using errcode='42501'; end if;
    if expected_gap is distinct from version then raise exception 'Stale gap' using errcode='40001'; end if;
    if decision='REVOKED' and coalesce(prior.state,'') not in ('CONFIRMED','UNSAFE') then raise exception 'Nothing to revoke'; end if;
  elsif prior.state in ('CONFIRMED','UNSAFE') and prior.exchange=session_row.exchange
      and prior.source_symbol=item.price_source_symbol and prior.currency=item.currency and prior.source=item.price_source then
    -- Preserve a contradictory trade for explicit review alongside the actual price.
    return version;
  end if;
  if prior.state=decision and (prior.exchange,prior.source_symbol,prior.currency,prior.source)
    is not distinct from (session_row.exchange,item.price_source_symbol,item.currency,item.price_source) then return version; end if;
  if decision='RESOLVED' and version=0 then return 0; end if;
  insert into public.instrument_session_gaps values(listing,day_date,version+1,session_row.exchange,
    session_row.revision,decision,now(),reviewer,explanation,item.price_source_symbol,item.currency,item.price_source);
  if decision in ('REVOKED','CONFIRMED') then
    update public.price_acquisition_attempts t set finished_at=now(),outcome='superseded'
      where t.instrument_id=listing and t.target_date=day_date and t.query_kind='daily_history'
        and t.source=item.price_source and t.finished_at is null;
    insert into public.price_acquisition_state as a(source,instrument_id,query_kind,target_date,status,next_attempt_at)
      values(item.price_source,listing,'daily_history',day_date,
        case when decision='CONFIRMED' then 'resolved' else 'pending' end,
        case when decision='REVOKED' then now() end)
      on conflict(source,instrument_id,query_kind,target_date) do update set status=excluded.status,
        next_attempt_at=excluded.next_attempt_at, lease_token=null,lease_expires_at=null,
        transient_attempts=0,daily_attempts=0,updated_at=now();
  end if;
  if decision<>'RESOLVED' then
    update public.ledger_write_state set revision=revision+1 where id;
    perform public.queue_listed_repair(listing,day_date);
  end if;
  return version+1;
end;
$$;
revoke all on function public.record_listed_gap(uuid,date,text,integer,uuid,text) from public,anon,authenticated,service_role;

create function public.review_listed_gap(listing uuid, day_date date, decision text, expected_gap integer,
  reviewer uuid, explanation text, expected_session integer, expected_symbol text, expected_exchange text, expected_currency text) returns integer language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.ledger_write_state where id for update;
  if not exists(select 1 from public.instruments i join public.market_sessions s
      on s.exchange=coalesce(i.price_source_exchange,i.exchange)
      where i.id=listing and s.session_date=day_date and s.revision=expected_session
        and i.price_source_symbol=expected_symbol and s.exchange=expected_exchange and i.currency=expected_currency) then
    raise exception 'Stale listing review' using errcode='40001';
  end if;
  if decision not in ('CONFIRMED','REVOKED','UNSAFE') then raise exception 'Invalid review'; end if;
  return public.record_listed_gap(listing,day_date,decision,expected_gap,reviewer,explanation);
end;
$$;
revoke all on function public.review_listed_gap(uuid,date,text,integer,uuid,text,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.review_listed_gap(uuid,date,text,integer,uuid,text,integer,text,text,text) to service_role;

-- Fence empty responses too. The original RPC checks returned price rows only.
create function public.complete_listed_acquisition(lease_token uuid,outcome text,reason text,
  retry_after_seconds integer,prices jsonb,expected_symbol text,expected_currency text,
  expected_exchange text,expected_session integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare work public.price_acquisition_state; decision text;
begin
  perform 1 from public.ledger_write_state where id for update;
  select a.* into work from public.price_acquisition_state a join public.instruments i on i.id=a.instrument_id
    join public.market_session_policy p on a.target_date>=p.effective_from and p.rule_version<>'comparison-v1'
    left join public.market_sessions s on s.exchange=expected_exchange and s.session_date=a.target_date
    left join public.market_session_revisions r on r.exchange=s.exchange and r.session_date=s.session_date
      and r.revision=s.revision and r.rule_version=p.rule_version
    where a.lease_token=complete_listed_acquisition.lease_token and a.query_kind='daily_history'
      and i.price_source_symbol=expected_symbol and i.currency=expected_currency and i.active
      and coalesce(i.price_source_exchange,i.exchange)=expected_exchange and coalesce(r.revision,0)=expected_session
    for update of a;
  if not found then return false; end if;
  if not public.complete_price_acquisition(lease_token,outcome,reason,retry_after_seconds,prices) then return false; end if;
  decision := case when outcome='success' then 'RESOLVED'
    when outcome='unavailable' and reason='DATE_NOT_PUBLISHED' then 'PRESUMED'
    when outcome='failed' and exists(select 1 from public.price_acquisition_state a
      where (a.instrument_id,a.source,a.query_kind,a.target_date)=(work.instrument_id,work.source,work.query_kind,work.target_date)
        and a.status='needs_attention' and a.daily_attempts>=7) then 'UNAVAILABLE' end;
  if decision is not null then
    perform public.record_listed_gap(work.instrument_id,work.target_date,decision,null);
  end if;
  return true;
end;
$$;
revoke all on function public.complete_listed_acquisition(uuid,text,text,integer,jsonb,text,text,text,integer)
  from public,anon,authenticated;
grant execute on function public.complete_listed_acquisition(uuid,text,text,integer,jsonb,text,text,text,integer) to service_role;

create function public.listed_session_evidence(target_date date,instrument_ids uuid[],since_date date default null)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('effectiveFrom',p.effective_from,'ruleVersion',p.rule_version,
    'days',coalesce((select jsonb_agg(jsonb_build_object(
      'instrumentId',i.id,'sourceSymbol',i.price_source_symbol,'venue',r.exchange,'date',r.session_date,
      'revision',r.revision,'gapRevision',g.revision,'status',r.status,'unsafe',coalesce(g.state='UNSAFE',false),
      'lookup',case g.state when 'CONFIRMED' then 'confirmed' when 'PRESUMED' then 'missing'
        when 'UNAVAILABLE' then 'exhausted' else 'unknown' end) order by i.id,r.session_date)
    from public.instruments i join public.market_sessions s on s.exchange=coalesce(i.price_source_exchange,i.exchange)
    join public.market_session_revisions r on (r.exchange,r.session_date,r.revision)=(s.exchange,s.session_date,s.revision)
    left join lateral (select * from public.instrument_session_gaps a
      where a.instrument_id=i.id and a.session_date=s.session_date order by a.revision desc limit 1) g
      on g.exchange=s.exchange and g.source_symbol=i.price_source_symbol and g.currency=i.currency and g.source=i.price_source
    where i.id=any(instrument_ids) and i.active and i.price_update_enabled and i.asset_type in ('stock','etf')
      and i.price_source=case when s.exchange in ('SSE','SZSE') then 'eastmoney' else 'yahoo_finance' end
      and r.rule_version=p.rule_version and s.session_date between greatest(p.effective_from,since_date) and target_date),'[]'::jsonb))
  from public.market_session_policy p where p.effective_from<=target_date and p.rule_version<>'comparison-v1';
$$;
revoke all on function public.listed_session_evidence(date,uuid[],date) from public,anon,authenticated;
grant execute on function public.listed_session_evidence(date,uuid[],date) to service_role;

-- Publication planning is a read of current revisions, independent of security holdings.
-- A missing policy returns SQL null. An active policy with no sessions returns an empty list.
create function public.fund_session_evidence() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('effectiveFrom',p.effective_from,
    'sessions',coalesce((select jsonb_agg(jsonb_build_object(
      'exchange',r.exchange,'session_date',r.session_date,'status',r.status) order by r.session_date,r.exchange)
      from public.market_sessions s join public.market_session_revisions r using(exchange,session_date,revision)
      where r.rule_version=p.rule_version and r.session_date>=p.effective_from and r.checked_at<=now()),'[]'::jsonb),
    'latestNav',coalesce((select jsonb_object_agg(n.id,n.nav_date) from (
      select i.id,max(v.price_date) nav_date from public.instruments i
      join public.instrument_prices v on v.instrument_id=i.id
      where i.active and i.price_update_enabled and i.asset_type='mutual_fund'
        and i.exchange='INVESTNOW' and i.price_source='custom' and i.currency='NZD'
        and v.provider='FundRock' and v.source_symbol=i.price_source_symbol and v.currency=i.currency
        and v.price_date<=(now() at time zone 'Pacific/Auckland')::date and v.close_price>0
        and not v.is_adjusted and not v.is_estimated and v.source_transaction_id is null group by i.id
    ) n),'{}'::jsonb))
  from public.market_session_policy p where p.rule_version<>'comparison-v1'
    and p.effective_from<=(now() at time zone 'Pacific/Auckland')::date;
$$;
revoke all on function public.fund_session_evidence() from public,anon,authenticated;
grant execute on function public.fund_session_evidence() to service_role;

-- Read the reference NAV and its publication calendar at one database snapshot.
create function public.kernel_anchor_publication() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('anchors',public.list_kernel_nta_anchors(),'evidence',public.fund_session_evidence());
$$;
revoke all on function public.kernel_anchor_publication() from public,anon,authenticated;
grant execute on function public.kernel_anchor_publication() to service_role;

-- Global diagnostics expose only decision facts, never operator notes or raw provider evidence.
create function public.market_session_report(day_date date) returns jsonb
language sql stable security definer set search_path='' as $$
  with policy as (
    select effective_from from public.market_session_policy where rule_version='listed-v1'
  ), current_days as (
    select r.* from public.market_sessions s join public.market_session_revisions r using(exchange,session_date,revision)
    where r.session_date=day_date
  ), listings as (
    select i.*,coalesce(i.price_source_exchange,i.exchange) venue from public.instruments i
    where i.active and i.price_update_enabled and i.asset_type in ('stock','etf') and i.price_source_symbol is not null
      and i.price_source=case when coalesce(i.price_source_exchange,i.exchange) in ('SSE','SZSE')
        then 'eastmoney' else 'yahoo_finance' end
  )
  select jsonb_build_object('date',day_date,'effectiveFrom',(select effective_from from policy),
    'outstanding',coalesce((select jsonb_agg(q order by q.date,q.venue) from (
      select r.exchange venue,min(r.session_date) date,count(*) total
      from public.market_sessions s join public.market_session_revisions r using(exchange,session_date,revision)
      where r.session_date<day_date and (r.status in ('PENDING','ERROR') or
        (r.method='DUAL_SOURCE_INFERRED' and r.recheck_status is distinct from 'COMPLETE'))
        and (not exists(select 1 from policy where effective_from<=day_date)
          or (r.rule_version='listed-v1' and r.session_date>=(select effective_from from policy)))
      group by r.exchange) q),'[]'::jsonb),
    'sessions',coalesce((select jsonb_agg(jsonb_build_object(
      'venue',r.exchange,'revision',r.revision,'status',r.status,'method',r.method,'attempt',r.attempt,
      'checkedAt',r.checked_at,'nextCheckAt',r.next_check_at,'recheck',r.recheck_status,
      'yahoo',r.yahoo_outcome,'eastmoney',r.eastmoney_outcome,
      'yahooActivity',day_date=any(r.yahoo_dates),'eastmoneyActivity',day_date=any(r.eastmoney_dates),
      'legacy',r.legacy_status,'active',r.rule_version='listed-v1' and exists(select 1 from policy where effective_from<=day_date),
      'history',(select jsonb_agg(h) from (select x.revision,x.status,x.method,x.checked_at as "checkedAt"
        from public.market_session_revisions x where x.exchange=r.exchange and x.session_date=day_date
        and x.revision<r.revision order by x.revision desc limit 5) h)
    ) order by r.exchange) from current_days r),'[]'::jsonb),
    'listings',coalesce((select jsonb_agg(jsonb_build_object(
      'id',i.id,'symbol',i.price_source_symbol,'name',i.short_name,'venue',i.venue,'currency',i.currency,
      'gap',case when (g.exchange,g.source,g.source_symbol,g.currency)=(i.venue,i.price_source,i.price_source_symbol,i.currency)
        then g.state end,'revision',coalesce(g.revision,0),'retry',a.status,'nextAttemptAt',a.next_attempt_at,
      'canRetry',i.price_source='yahoo_finance' and a.lease_token is null and a.status is distinct from 'pending'
        and (a.reason is distinct from 'SOURCE_COOLDOWN' or coalesce(a.next_attempt_at<=now(),false)),
      'basisDate',b.price_date,'close',b.close_price::text,'manual',coalesce(b.provider='manual',false),
      'missing',(select count(*) from public.market_sessions m join public.market_session_revisions d using(exchange,session_date,revision)
        join lateral (select * from public.instrument_session_gaps j where j.instrument_id=i.id
          and j.session_date=m.session_date order by j.revision desc limit 1) miss on true
        where m.exchange=i.venue and d.status='OPEN' and d.rule_version='listed-v1'
          and m.session_date between (select effective_from from policy) and day_date
          and (b.price_date is null or m.session_date>b.price_date) and miss.state in ('CONFIRMED','PRESUMED')
          and (miss.exchange,miss.source,miss.source_symbol,miss.currency)=(i.venue,i.price_source,i.price_source_symbol,i.currency))
      ) order by i.venue,i.price_source_symbol,i.id)
      from listings i join current_days r on r.exchange=i.venue
      left join lateral (select * from public.instrument_session_gaps j where j.instrument_id=i.id
        and j.session_date=day_date order by j.revision desc limit 1) g on true
      left join public.price_acquisition_state a on a.instrument_id=i.id and a.source=i.price_source
        and a.target_date=day_date and a.query_kind='daily_history'
      left join lateral (select p.price_date,p.close_price,p.provider from public.instrument_prices p where p.instrument_id=i.id
        and p.price_date<=day_date and p.currency=i.currency and not p.is_adjusted and not p.is_estimated
        and p.close_price>0 and (p.provider='manual' or (p.source_symbol=i.price_source_symbol
        and p.provider=case i.price_source when 'eastmoney' then 'Eastmoney' else 'Yahoo Finance' end))
        order by p.price_date desc,(p.provider='manual') desc,p.updated_at desc,p.id limit 1) b on true
      where r.rule_version='listed-v1' and exists(select 1 from policy where effective_from<=day_date)
    ),'[]'::jsonb));
$$;
revoke all on function public.market_session_report(date) from public,anon,authenticated;
grant execute on function public.market_session_report(date) to service_role;

-- The same locked calculation produces the preview and validates its replay.
create function public.manage_market_session(actor uuid, command jsonb, expected_impact jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target date := (command->>'date')::date;
  venue text := command->>'venue';
  action text := command->>'action';
  listing uuid := (command->>'instrumentId')::uuid;
  note text := btrim(command->>'reason');
  row_data public.market_session_revisions;
  item public.instruments;
  gap public.instrument_session_gaps;
  impact jsonb;
  ledger text;
  checked timestamptz;
  first_day date;
  last_day date;
  affected integer;
  funds integer;
  version integer;
begin
  select revision::text into strict ledger from public.ledger_write_state where id for update;
  perform 1 from public.user_roles where user_id=actor and role='admin' and is_active for share;
  if not found then raise exception 'Active administrator required' using errcode='42501'; end if;
  if action is null or action not in ('OPEN','CLOSED','CONFIRMED','REVOKED','RETRY','UNSAFE')
    or (action in ('OPEN','CLOSED'))<>(listing is null) or coalesce(length(note),0) not between 1 and 500
    or target is null or target>=(now() at time zone 'Asia/Shanghai')::date then
    raise exception 'Invalid decision' using errcode='22023';
  end if;
  select r.* into row_data from public.market_sessions s join public.market_session_revisions r
    using(exchange,session_date,revision) join public.market_session_policy p on p.rule_version=r.rule_version
    where s.exchange=venue and s.session_date=target and r.rule_version='listed-v1' and p.effective_from<=target;
  if not found or row_data.revision is distinct from (command->>'revision')::integer then
    raise exception 'Session changed or inactive' using errcode='40001';
  end if;
  if listing is not null then
    select * into item from public.instruments i where i.id=listing and i.active and i.price_update_enabled
      and i.asset_type in ('stock','etf') and coalesce(i.price_source_exchange,i.exchange)=venue
      and i.price_source_symbol=command->>'symbol' and i.currency=command->>'currency'
      and i.price_source=case when venue in ('SSE','SZSE') then 'eastmoney' else 'yahoo_finance' end for share;
    if not found then raise exception 'Listing changed' using errcode='40001'; end if;
    select * into gap from public.instrument_session_gaps g where g.instrument_id=listing and g.session_date=target
      order by g.revision desc limit 1;
    if coalesce(gap.revision,0) is distinct from (command->>'gapRevision')::integer
      or (gap.revision is not null and (gap.exchange,gap.source,gap.source_symbol,gap.currency)
        is distinct from (venue,item.price_source,item.price_source_symbol,item.currency)) then
      raise exception 'Gap changed' using errcode='40001';
    end if;
    if (action='RETRY' and exists(select 1 from public.price_acquisition_state a where
      a.instrument_id=listing and a.source=item.price_source and a.query_kind='daily_history' and a.target_date=target
      and (a.lease_token is not null or a.status='pending' or (a.reason='SOURCE_COOLDOWN' and coalesce(a.next_attempt_at>now(),true)))))
      or (action in ('CONFIRMED','RETRY') and row_data.status<>'OPEN')
      or (action='REVOKED' and coalesce(gap.state,'') not in ('CONFIRMED','UNSAFE'))
      or (action='RETRY' and (item.price_source<>'yahoo_finance' or gap.state in ('CONFIRMED','UNSAFE')))
      or (action='CONFIRMED' and gap.state='UNSAFE')
      or (action in ('CONFIRMED','RETRY') and exists(select 1 from public.instrument_prices p
        where p.instrument_id=listing and p.price_date=target and not p.is_adjusted and not p.is_estimated
        and p.currency=item.currency and (p.source_symbol=item.price_source_symbol or p.provider='manual'))) then
      raise exception 'Conflicting listing decision' using errcode='40001';
    end if;
  end if;
  if action='CLOSED' and (exists(select 1 from public.market_session_revisions r
    where r.exchange=venue and r.session_date=target and (r.method='VENUE_TRADE' or
      (venue<>'NYSE_ARCA' and (r.method='BENCHMARK' or target=any(r.yahoo_dates) or target=any(r.eastmoney_dates)))))
    or exists(select 1 from public.instruments i join public.instrument_prices p on p.instrument_id=i.id
    where coalesce(i.price_source_exchange,i.exchange)=venue and i.asset_type in ('stock','etf')
      and p.price_date=target and not p.is_adjusted and not p.is_estimated and p.source_symbol=i.price_source_symbol
      and p.currency=i.currency and p.provider in ('Yahoo Finance','Eastmoney'))) then
    raise exception 'Trading evidence conflicts' using errcode='40001';
  end if;
  select count(*),case when bool_and(boundary is not null) then max(boundary) end into affected,last_day
  from public.instruments i cross join lateral (
    select min(p.price_date) boundary from public.instrument_prices p where p.instrument_id=i.id
      and p.price_date>target and p.currency=i.currency and not p.is_adjusted and not p.is_estimated
      and p.close_price>0 and p.source_symbol=i.price_source_symbol
      and p.provider=case i.price_source when 'eastmoney' then 'Eastmoney' else 'Yahoo Finance' end
  ) b where i.active and i.price_update_enabled and i.asset_type in ('stock','etf')
    and coalesce(i.price_source_exchange,i.exchange)=venue and (listing is null or i.id=listing);
  select count(*) into funds from public.instruments i where listing is null and i.active and i.price_update_enabled
    and i.asset_type='mutual_fund' and (venue='NZX' or i.underlying_exchange=venue);
  first_day := target;
  impact := jsonb_build_object('command',command,'ledger',ledger,'listings',affected,'funds',funds,
    'snapshots',(select count(*) from public.portfolio_snapshot_headers h where h.snapshot_date>=first_day
      and (last_day is null or h.snapshot_date<=last_day) and affected>0 and action<>'RETRY'),
    'through',last_day);
  if expected_impact is null then return impact; end if;
  if impact<>expected_impact then raise exception 'Preview changed' using errcode='40001'; end if;
  if action in ('OPEN','CLOSED') then
    checked := clock_timestamp();
    version := public.record_market_session(to_jsonb(row_data)||jsonb_build_object('status',action,
      'method','REVIEWED','actor_id',actor,'reason',note,'checked_at',checked,'confirmed_at',checked,
      'recheck_status',null,'next_check_at',null,'yahoo_proof',null,'eastmoney_proof',null),row_data.revision);
  elsif action='RETRY' then
    insert into public.price_acquisition_state as a(source,instrument_id,query_kind,target_date)
      values(item.price_source,listing,'daily_history',target)
      on conflict(source,instrument_id,query_kind,target_date) do update set status='pending',
      next_attempt_at=now(),daily_attempts=0,transient_attempts=0,updated_at=now()
      where a.lease_token is null and a.status<>'pending' and
        (a.reason is distinct from 'SOURCE_COOLDOWN' or a.next_attempt_at<=now());
    if not found then raise exception 'Already queued or leased' using errcode='40001'; end if;
  else
    version := public.review_listed_gap(listing,target,action,coalesce(gap.revision,0),actor,note,
      row_data.revision,item.price_source_symbol,venue,item.currency);
  end if;
  return jsonb_build_object('applied',true,'revision',version);
end;
$$;
revoke all on function public.manage_market_session(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.manage_market_session(uuid,jsonb,jsonb) to service_role;

-- Comparison has no automatic promotion date. Without policy only manual checks run.
create function public.market_check_targets(day_date date, requested text, actor uuid, follow_up boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare boundary date; enabled date;
begin
  select effective_from,case when rule_version='listed-v1' then effective_from end into enabled,boundary
    from public.market_session_policy where rule_version in ('listed-v1','comparison-v1');
  if actor is null and (enabled is null or enabled>day_date) then return '[]'; end if;
  if actor is not null and not exists(select 1 from public.user_roles where user_id=actor and role='admin' and is_active)
    then raise exception 'Administrator required' using errcode='42501'; end if;
  return (with venues(exchange) as (values('NASDAQ'),('NYSE_ARCA'),('SSE'),('SZSE'),('LSE'),('NZX')),
    candidates as (
      select exchange,day_date session_date from venues where requested='ALL' or requested=exchange
      union
      select exchange,day_date-n from venues cross join generate_series(1,14) n
        where follow_up and actor is null and day_date-n>=enabled
      union
      select s.exchange,s.session_date from public.market_sessions s join public.market_session_revisions r
        using(exchange,session_date,revision) where follow_up and actor is null and r.status in ('PENDING','ERROR')
        and s.session_date between enabled and day_date-1 and r.next_check_at<=now()
    )
    select coalesce(jsonb_agg(q),'[]'::jsonb) from (
      select c.exchange,c.session_date,coalesce(r.revision,0) revision,coalesce(r.attempt,0) attempt,
        coalesce(r.method='VENUE_CONTROL_REQUIRED',false) arca_disputed,
        case when c.session_date>=boundary then 'listed-v1' else 'comparison-v1' end rule_version,
        (select max(m.session_date) from public.market_sessions m join public.market_session_revisions h
          using(exchange,session_date,revision) where m.exchange=c.exchange and m.session_date<c.session_date
            and m.session_date>=c.session_date-92 and h.status='OPEN') predecessor
      from candidates c left join public.market_sessions s using(exchange,session_date)
      left join public.market_session_revisions r using(exchange,session_date,revision)
      where (r.revision is null or (r.rule_version='comparison-v1' and c.session_date>=boundary)
        or (r.method not in ('REVIEWED','VENUE_TRADE','DUAL_SOURCE_INFERRED')
        and (actor is not null or (follow_up and r.status in ('PENDING','ERROR') and r.next_check_at<=now()))))
      order by (c.session_date=day_date) desc,coalesce(r.next_check_at,c.session_date::timestamp at time zone 'UTC'),
        c.session_date,c.exchange limit 12
    ) q);
end;
$$;
revoke all on function public.market_check_targets(date,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.market_check_targets(date,text,uuid,boolean) to service_role;

alter function public.export_ledger_backup(uuid) rename to export_ledger_backup_before_sessions;
revoke all on function public.export_ledger_backup_before_sessions(uuid) from public,anon,authenticated,service_role;
create function public.export_ledger_backup(excluded_job_run_id uuid default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select public.export_ledger_backup_before_sessions(excluded_job_run_id)||jsonb_build_object(
    '_market_sessions','revisions-v1',
    'market_session_policy',coalesce((select jsonb_agg(t order by id) from public.market_session_policy t),'[]'),
    'market_session_revisions',coalesce((select jsonb_agg(t order by exchange,session_date,revision) from public.market_session_revisions t),'[]'),
    'market_sessions',coalesce((select jsonb_agg(t order by exchange,session_date) from public.market_sessions t),'[]'),
    'instrument_session_gaps',coalesce((select jsonb_agg(t order by instrument_id,session_date,revision) from public.instrument_session_gaps t),'[]'));
$$;
revoke all on function public.export_ledger_backup(uuid) from public,anon,authenticated;
grant execute on function public.export_ledger_backup(uuid) to service_role;
notify pgrst,'reload schema';

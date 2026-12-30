-- TEST comparison only. Preserve the existing tables, privileges and listed valuation gates.

create or replace function public.record_market_session(observation jsonb, expected_revision integer) returns integer
language plpgsql security definer set search_path='' as $$
declare
  item public.market_session_revisions;
  prior public.market_session_revisions;
  policy public.market_session_policy;
  cutoff timestamptz;
  trial boolean;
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
  -- Repeated transport proofs still apply to listed valuation. The scheduled comparison
  -- accepts a single pair of predecessor histories after the regular publication window.
  trial := item.rule_version='comparison-v1' and item.yahoo_proof is null and item.eastmoney_proof is null
    and exists(select 1 from public.market_session_policy p
      where p.rule_version='comparison-v1' and p.effective_from<=item.session_date);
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
  elsif trial and item.method='DUAL_SOURCE_INFERRED' then
    if extract(isodow from item.session_date)>5 or item.confirmed_at is distinct from item.checked_at
       or item.next_check_at is not null or item.predecessor is null
       or item.attempt<=coalesce(prior.attempt,0) or prior.method='DUAL_SOURCE_INFERRED'
       or item.checked_at < cutoff + (case item.exchange
         when 'SSE' then interval '20 minutes' when 'SZSE' then interval '20 minutes'
         else interval '15 minutes' end)
       or item.predecessor<>all(item.yahoo_dates) or item.predecessor<>all(item.eastmoney_dates)
       or item.predecessor<any(item.yahoo_dates) or item.predecessor<any(item.eastmoney_dates)
       or exists(select 1 from public.market_sessions s join public.market_session_revisions r
         using(exchange,session_date,revision) where s.exchange=item.exchange and (
           (s.session_date=item.predecessor and r.status<>'OPEN') or
           (s.session_date>item.predecessor and s.session_date<item.session_date and r.status='OPEN')))
    then raise exception 'Invalid comparison histories'; end if;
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

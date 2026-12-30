-- Only listed inference has overlapping recovery. Comparison closures are final for the trial.
create or replace function public.market_session_report(day_date date) returns jsonb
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
        (r.rule_version='listed-v1' and r.method='DUAL_SOURCE_INFERRED' and r.recheck_status is distinct from 'COMPLETE'))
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

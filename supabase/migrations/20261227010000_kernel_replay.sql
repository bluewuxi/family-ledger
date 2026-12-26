-- Preserve existing ownership and execute grants. No data backfill.
create or replace function public.reconcile_kernel_foundation() returns integer
-- Keep evidence timestamps and date keys stable across caller sessions.
language plpgsql security definer set search_path=public
set timezone='UTC' set datestyle='ISO, YMD' as $$
declare
  s kernel_nta_refresh_state%rowtype;
  basis jsonb;
  retire_ids uuid[];
  amend_ids uuid[];
  add_dates date[];
  n integer;
  total integer := 0;
  source constant text := 'Kernel Estimate (Foundation US 500)';
begin
  perform 1 from ledger_write_state where id for update;
  for s in select * from kernel_nta_refresh_state where foundation_from is not null for update loop
    if not exists(select from instruments where id=s.instrument_id and price_source='kernel_estimate'
        and currency='NZD' and exchange='KERNEL')
      or not exists(select from instruments where id=s.foundation_id and price_source='custom'
        and price_source_symbol='FS_US_500' and exchange='INVESTNOW' and currency='NZD')
      then raise exception 'Invalid Foundation reference configuration'; end if;

    -- Select the root before pairing. Exact-date joins cannot bridge an unpaired interval.
    with nav as materialized (
      select id, price_date d, close_price v, fetched_at acquired
      from instrument_prices where instrument_id=s.foundation_id and provider='FundRock'
        and currency='NZD' and source_symbol='FS_US_500' and not is_estimated and not is_adjusted
        and close_price>0 and source_transaction_id is null
    )
    select coalesce(jsonb_object_agg(t.d,jsonb_build_object(
      'version',1,'root',a.id,'actual',a.kernel_unit_price::text,'anchor_date',a.anchor_date,
      'base',b.id,'base_value',b.v::text,'base_at',b.acquired,'target',t.id,
      'target_value',t.v::text,'target_at',t.acquired,
      'price',round((a.kernel_unit_price*t.v)::numeric(70,40)/b.v,10)::text)), '{}') into basis
    from nav t cross join lateral (
      select * from kernel_price_anchors where instrument_id=s.instrument_id and derived_from_anchor_id is null
        and anchor_date<=t.d order by anchor_date desc,created_at desc,id desc limit 1
    ) a join nav b on b.d=a.anchor_date
    where t.d>=s.foundation_from and t.d>a.anchor_date
      and not exists(select from instrument_prices p where p.instrument_id=s.instrument_id and p.price_date=t.d
        and (not p.is_estimated or p.provider<>source or p.source_transaction_id is not null));

    -- The ledger lock serializes price writers. Even an empty statement advances
    -- the revision, so classify actual row changes before issuing any DML.
    with current_estimates as (
      select id, price_date, close_price from instrument_prices
      where instrument_id=s.instrument_id and price_date>=s.foundation_from
        and is_estimated and provider=source and source_transaction_id is null
    ), desired as (
      select key::date as d, (value->>'price')::numeric as price from jsonb_each(basis)
    )
    select array_agg(p.id) filter (where t.d is null),
           array_agg(p.id) filter (where t.d is not null and p.id is not null and p.close_price is distinct from t.price),
           array_agg(t.d) filter (where p.id is null)
      into retire_ids, amend_ids, add_dates
      from current_estimates p full join desired t on t.d=p.price_date;

    if retire_ids is not null then
      delete from instrument_prices where id=any(retire_ids);
      get diagnostics n = row_count;
      total := total+n;
    end if;

    if amend_ids is not null then
      update instrument_prices p
        set close_price=(basis->p.price_date::text->>'price')::numeric, fetched_at=now(), updated_at=now()
        where p.id=any(amend_ids);
      get diagnostics n = row_count;
      total := total+n;
    end if;

    if add_dates is not null then
      insert into instrument_prices(instrument_id,price_date,close_price,currency,provider,source_symbol,is_adjusted,is_estimated,fetched_at)
        select s.instrument_id,d,(basis->d::text->>'price')::numeric,'NZD',source,'FS_US_500',false,true,now()
        from unnest(add_dates) as dates(d);
      get diagnostics n = row_count;
      total := total+n;
    end if;

    if s.foundation_dirty_from is not null or s.foundation_basis<>basis then
      -- Keep both calculation inputs even when a correction rounds to the same unit price.
      insert into instrument_price_revisions(instrument_id,provider,price_date,lease_token,before_value,after_value)
        select s.instrument_id,source,d::date,gen_random_uuid(),s.foundation_basis->d,coalesce(basis->d,'null'::jsonb)
        from jsonb_object_keys(s.foundation_basis||basis) as keys(d)
        where s.foundation_basis->d is distinct from basis->d;
      update ledger_write_state set revision=revision+1 where id;
      update kernel_nta_refresh_state set foundation_basis=basis,foundation_dirty_from=null where instrument_id=s.instrument_id;
    end if;
  end loop;
  return total;
end $$;

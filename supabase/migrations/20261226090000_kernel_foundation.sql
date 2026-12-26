begin;

-- Null until an independently reviewed per-ledger activation. Export already serializes the full state row.
alter table public.kernel_nta_refresh_state
  add column foundation_from date,
  add column foundation_id uuid references public.instruments(id),
  add column foundation_dirty_from date,
  add column foundation_basis jsonb not null default '{}',
  add constraint kernel_reference_pair check ((foundation_from is null) = (foundation_id is null)
    and foundation_id <> instrument_id and jsonb_typeof(foundation_basis)='object');

-- Activation is a separate operator change under the ledger lock. Ordinary refreshes cannot move the boundary.
create function public.guard_foundation_boundary() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.foundation_from is not null and (new.foundation_from,new.foundation_id) is distinct from
    (old.foundation_from,old.foundation_id) then raise exception 'Frozen Kernel boundary'; end if;
  if old.foundation_from is null and new.foundation_from is not null then
    perform 1 from ledger_write_state where id for update;
    if not exists(select from instruments k join instruments f on f.id=new.foundation_id
      where k.id=new.instrument_id and k.price_update_enabled and f.price_update_enabled
      and k.price_source='kernel_estimate' and k.exchange='KERNEL' and k.currency='NZD'
      and f.price_source='custom' and f.price_source_symbol='FS_US_500' and f.currency='NZD' and f.exchange='INVESTNOW')
      or old.pending_snapshot_from is not null or exists(select from instrument_prices
      where instrument_id=new.instrument_id and price_date>=new.foundation_from)
      or exists(select from portfolio_snapshot_headers where snapshot_date>=new.foundation_from and is_available)
      or not exists(select from instrument_prices where instrument_id=new.foundation_id and price_date=(
        select max(anchor_date) from kernel_price_anchors where instrument_id=new.instrument_id
          and derived_from_anchor_id is null and anchor_date<new.foundation_from)
        and provider='FundRock' and source_symbol='FS_US_500' and currency='NZD' and close_price>0
        and not is_adjusted and not is_estimated and source_transaction_id is null)
      then raise exception 'Unsafe Kernel cutover'; end if;
    new.foundation_dirty_from := new.foundation_from;
    update ledger_write_state set revision=revision+1 where id;
  end if;
  return new;
end $$;
revoke all on function public.guard_foundation_boundary() from public,anon,authenticated;
create trigger guard_foundation_boundary before update of foundation_from,foundation_id on public.kernel_nta_refresh_state
for each row execute function public.guard_foundation_boundary();

-- Protect the configured identities. Disabling a download must not silently select a different reference.
create function public.guard_fund_mapping() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if (old.price_source,old.price_source_symbol,old.price_source_exchange,old.exchange,old.currency,old.price_update_enabled,old.asset_type)
    is distinct from (new.price_source,new.price_source_symbol,new.price_source_exchange,new.exchange,new.currency,new.price_update_enabled,new.asset_type)
    and exists(select from kernel_nta_refresh_state where foundation_from is not null and old.id in (instrument_id,foundation_id))
    then raise exception 'Active valuation mapping requires a reviewed transition'; end if;
  return new;
end $$;
revoke all on function public.guard_fund_mapping() from public,anon,authenticated;
create trigger guard_fund_mapping before update on public.instruments for each row execute function public.guard_fund_mapping();

create function public.reconcile_kernel_foundation() returns integer
language plpgsql security definer set search_path=public as $$
declare
  s kernel_nta_refresh_state%rowtype;
  basis jsonb;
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

    delete from instrument_prices p where p.instrument_id=s.instrument_id and p.price_date>=s.foundation_from
      and p.is_estimated and p.provider=source and p.source_transaction_id is null and not (basis ? p.price_date::text);
    get diagnostics n = row_count;
    total := total+n;

    insert into instrument_prices(instrument_id,price_date,close_price,currency,provider,source_symbol,is_adjusted,is_estimated,fetched_at)
      select s.instrument_id,key::date,(value->>'price')::numeric,'NZD',source,'FS_US_500',false,true,now()
      from jsonb_each(basis)
    on conflict(instrument_id,provider,price_date) do update set close_price=excluded.close_price,
      fetched_at=excluded.fetched_at,updated_at=now()
      where instrument_prices.is_estimated and instrument_prices.source_transaction_id is null
        and instrument_prices.close_price is distinct from excluded.close_price;
    get diagnostics n = row_count;
    total := total+n;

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
revoke all on function public.reconcile_kernel_foundation() from public,anon,authenticated;
grant execute on function public.reconcile_kernel_foundation() to service_role;

-- Check the final transaction state after the price and its evidence have both been saved.
create function public.verify_kernel_basis() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if exists(select from instrument_prices p join kernel_nta_refresh_state s on s.instrument_id=p.instrument_id
    where p.id=new.id and p.price_date>=s.foundation_from and p.is_estimated and
      (p.provider<>'Kernel Estimate (Foundation US 500)' or p.source_symbol is distinct from 'FS_US_500'
        or p.is_adjusted or p.currency<>'NZD' or p.source_transaction_id is not null
        or (s.foundation_basis->p.price_date::text->>'price')::numeric is distinct from p.close_price))
    then raise exception 'Unverified Kernel estimate'; end if;
  return null;
end $$;
revoke all on function public.verify_kernel_basis() from public,anon,authenticated;
create constraint trigger verify_kernel_basis after insert or update on public.instrument_prices
deferrable initially deferred for each row when (new.is_estimated) execute function public.verify_kernel_basis();

-- Ingestion commits independently. A failed second step cannot expose a mixed snapshot.
create function public.track_foundation_input() returns trigger language plpgsql security definer set search_path=public as $$
declare p instrument_prices%rowtype;
begin
  if tg_op='UPDATE' and (old.instrument_id,old.price_date,old.provider) is distinct from
      (new.instrument_id,new.price_date,new.provider) and exists(
      select from kernel_nta_refresh_state where foundation_from is not null and
        (instrument_id in (old.instrument_id,new.instrument_id) or foundation_id in (old.instrument_id,new.instrument_id)))
    then raise exception 'Cannot move a dated fund input'; end if;
  p := case when tg_op='DELETE' then old else new end;
  if p.provider='FundRock' then
    update kernel_nta_refresh_state set foundation_dirty_from=least(foundation_dirty_from,greatest(foundation_from,p.price_date))
      where foundation_id=p.instrument_id and (p.price_date>=foundation_from or exists(
        select from kernel_price_anchors where instrument_id=kernel_nta_refresh_state.instrument_id and anchor_date=p.price_date));
  end if;
  if exists(select from kernel_nta_refresh_state where (instrument_id=p.instrument_id or foundation_id=p.instrument_id)
    and p.price_date<foundation_from) then
    raise exception 'Protected fund history';
  end if;
  return null;
end $$;
revoke all on function public.track_foundation_input() from public,anon,authenticated;
create trigger track_foundation_input after insert or update or delete on public.instrument_prices
for each row execute function public.track_foundation_input();

-- A covered daily gap is resolved only after successful snapshot publication.
create function public.resolve_kernel_carry() returns trigger language plpgsql security definer set search_path=public as $$
begin
  update price_acquisition_state g set status='resolved',reason=null,next_attempt_at=null,updated_at=now()
    from kernel_nta_refresh_state s
    where g.instrument_id=s.instrument_id and g.source='kernel_estimate' and g.query_kind='daily_history'
      and g.target_date=old.snapshot_date and old.snapshot_date>=s.foundation_from
      and g.status<>'resolved' and g.lease_token is null
      and exists(select from portfolio_snapshot_headers where snapshot_date=old.snapshot_date and is_available);
  return null;
end $$;
revoke all on function public.resolve_kernel_carry() from public,anon,authenticated;
create trigger resolve_kernel_carry after delete on public.snapshot_pending_dates
for each row execute function public.resolve_kernel_carry();

-- Keep the legacy RPC signatures and serialize both old and new workers with activation.
alter function public.refresh_kernel_nta(uuid,date,timestamptz,jsonb,jsonb) rename to refresh_kernel_nta_legacy;
revoke all on function public.refresh_kernel_nta_legacy(uuid,date,timestamptz,jsonb,jsonb) from public,anon,authenticated,service_role;
create function public.refresh_kernel_nta(p_instrument_id uuid,p_from_date date,p_fetched_at timestamptz,p_anchors jsonb,p_estimates jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  perform 1 from ledger_write_state where id for update;
  if exists(select from kernel_nta_refresh_state where instrument_id=p_instrument_id and foundation_from is not null)
    then raise exception 'Legacy reference retired'; end if;
  return refresh_kernel_nta_legacy(p_instrument_id,p_from_date,p_fetched_at,p_anchors,p_estimates);
end $$;
revoke all on function public.refresh_kernel_nta(uuid,date,timestamptz,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.refresh_kernel_nta(uuid,date,timestamptz,jsonb,jsonb) to service_role;

alter function public.save_kernel_actual_anchor(uuid,date,numeric,text,integer,uuid,timestamptz) rename to save_kernel_actual_root;
revoke all on function public.save_kernel_actual_root(uuid,date,numeric,text,integer,uuid,timestamptz) from public,anon,authenticated,service_role;
create function public.save_kernel_actual_anchor(p_instrument_id uuid,p_anchor_date date,p_kernel_unit_price numeric,
  p_actual_source text,p_actual_price_precision integer,p_created_by_user_id uuid,p_fetched_at timestamptz)
returns jsonb language plpgsql security definer set search_path=public as $$
declare boundary date; result jsonb;
begin
  perform 1 from ledger_write_state where id for update;
  select foundation_from into boundary from kernel_nta_refresh_state where instrument_id=p_instrument_id;
  if p_anchor_date<boundary then raise exception 'Protected Kernel history'; end if;
  result := save_kernel_actual_root(p_instrument_id,p_anchor_date,p_kernel_unit_price,p_actual_source,
    p_actual_price_precision,p_created_by_user_id,p_fetched_at);
  if boundary is not null then
    update kernel_nta_refresh_state set foundation_dirty_from=least(foundation_dirty_from,p_anchor_date)
      where instrument_id=p_instrument_id and (result->>'pending_snapshot_from') is not null;
    perform reconcile_kernel_foundation();
    -- The regular revision-guarded maintenance queue owns the new regime.
    update kernel_nta_refresh_state set pending_snapshot_from=null where instrument_id=p_instrument_id
      and refresh_token=(result->>'refresh_token')::uuid and pending_snapshot_from>=boundary;
    result := jsonb_set(result,'{pending_snapshot_from}','null');
    select jsonb_set(result,'{anchor}',value) into result from jsonb_array_elements(list_kernel_nta_anchors())
      where value->>'id'=result->'anchor'->>'id';
  end if;
  return result;
end $$;
revoke all on function public.save_kernel_actual_anchor(uuid,date,numeric,text,integer,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.save_kernel_actual_anchor(uuid,date,numeric,text,integer,uuid,timestamptz) to service_role;
-- Preserve historical USF columns for replay. New pairing fields are read-only presentation evidence.
alter function public.list_kernel_nta_anchors() rename to list_kernel_legacy_anchors;
revoke all on function public.list_kernel_legacy_anchors() from public,anon,authenticated,service_role;
create function public.list_kernel_nta_anchors() returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(case when s.foundation_from is null then a else
    a||jsonb_build_object('foundation_from',s.foundation_from,'foundation_nav',p.close_price::text,
      'reference_date',(select max(price_date) from instrument_prices where instrument_id=s.foundation_id
        and provider='FundRock' and source_symbol='FS_US_500' and currency='NZD' and not is_estimated and not is_adjusted
        and close_price>0 and source_transaction_id is null),
      'reference_exchange',f.underlying_exchange,'reference_lag',f.price_publication_lag,
      'pairing_status',case when (a->>'anchor_date')::date<s.foundation_from then a->>'pairing_status'
        when p.id is null then 'pending' else 'paired' end) end order by idx),'[]'::jsonb)
  from jsonb_array_elements(list_kernel_legacy_anchors()) with ordinality r(a,idx)
  left join kernel_nta_refresh_state s on s.instrument_id=(a->>'instrument_id')::uuid
  left join instruments f on f.id=s.foundation_id
  left join instrument_prices p on p.instrument_id=s.foundation_id and p.price_date=(a->>'anchor_date')::date
    and p.provider='FundRock' and p.source_symbol='FS_US_500' and not p.is_adjusted and not p.is_estimated
    and p.currency='NZD' and p.close_price>0 and p.source_transaction_id is null;
$$;
revoke all on function public.list_kernel_nta_anchors() from public,anon,authenticated;
grant execute on function public.list_kernel_nta_anchors() to service_role;
-- jsonb_populate_recordset converts a JSON null retirement to SQL NULL on restore.
create function public.restore_kernel_retirement() returns trigger language plpgsql set search_path=public as $$
begin
  new.after_value := 'null'::jsonb;
  return new;
end $$;
revoke all on function public.restore_kernel_retirement() from public,anon,authenticated;
create trigger restore_kernel_retirement before insert on public.instrument_price_revisions
for each row when (new.after_value is null and new.before_value is not null and new.provider in
  ('Kernel Estimate (USF.NZ)','Kernel Estimate (USF NTA)','Kernel Estimate (Foundation US 500)'))
execute function public.restore_kernel_retirement();

alter function public.export_ledger_backup(uuid) rename to export_ledger_backup_before_foundation;
revoke all on function public.export_ledger_backup_before_foundation(uuid) from public,anon,authenticated,service_role;
create function public.export_ledger_backup(excluded_job_run_id uuid default null) returns jsonb
language sql stable security definer set search_path=public as $$
  select export_ledger_backup_before_foundation(excluded_job_run_id)||jsonb_build_object('_kernel_foundation','dated-v1');
$$;
revoke all on function public.export_ledger_backup(uuid) from public,anon,authenticated;
grant execute on function public.export_ledger_backup(uuid) to service_role;
notify pgrst,'reload schema';
commit;

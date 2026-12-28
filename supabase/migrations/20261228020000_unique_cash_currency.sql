-- Inactive cash still owns its currency. Existing duplicates must block the migration.
create unique index instruments_unique_cash_currency
  on public.instruments (currency) where asset_type = 'cash';

-- Keep the active ID/currency check. The unique index now guarantees cardinality.
create or replace function public.write_cash_movement(op text, actor_id uuid, expected_revision text, expected_version int,
  payload jsonb, legs jsonb, snapshots jsonb, retry_key uuid, digest text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare mid uuid:=(payload->>'id')::uuid; prior cash_movements; receipt cash_movement_requests;
  leg jsonb; snap jsonb; rev bigint;
begin
  select revision into rev from ledger_write_state where id for update;
  perform 1 from user_roles where user_id=actor_id and role='admin' and is_active for share;
  if not found then raise insufficient_privilege; end if;
  if op in ('create','lookup') then
    if retry_key is null or digest is null then raise check_violation; end if;
    select * into receipt from cash_movement_requests where actor=actor_id and request_key=retry_key;
    if found then
      if receipt.fingerprint<>digest then raise serialization_failure; end if;
      return receipt.result;
    end if;
    if op='lookup' then return null; end if;
  end if;
  if rev::text is distinct from expected_revision then raise serialization_failure; end if;
  if op='create' then
    insert into cash_movements(id,kind,trade_date,notes,version,created_at,created_by,updated_by)
    values(mid,payload->>'kind',(payload->>'tradeDate')::date,payload->>'notes',1,(payload->>'createdAt')::timestamptz,actor_id,actor_id);
  elsif op in ('update','delete','note') then
    select * into prior from cash_movements where id=mid for update;
    if not found or prior.version is distinct from expected_version or prior.kind is distinct from payload->>'kind' then raise serialization_failure; end if;
    if op<>'note' then delete from transactions where movement_id=mid; end if;
    if op='delete' then delete from cash_movements where id=mid;
    else
      update cash_movements set trade_date=(payload->>'tradeDate')::date,notes=payload->>'notes',
        version=version+1,updated_at=now(),updated_by=actor_id where id=mid;
    end if;
  else raise check_violation; end if;
  if op in ('create','update') then
    for leg in select value from jsonb_array_elements(legs) loop
      if not exists(select from instruments where id=(leg->>'instrumentId')::uuid and active and asset_type='cash'
        and currency=leg->>'currency')
      then raise check_violation; end if;
      insert into transactions(id,account_id,instrument_id,transaction_type,trade_date,gross_amount,fee,currency,
        transaction_source,movement_id,movement_role,created_at,created_by_user_id,updated_by_user_id)
      values((leg->>'id')::uuid,(leg->>'accountId')::uuid,(leg->>'instrumentId')::uuid,leg->>'transactionType',
        (payload->>'tradeDate')::date,(leg->>'grossAmount')::numeric,(leg->>'fee')::numeric,leg->>'currency',
        'movement',mid,leg->>'movementRole',(payload->>'createdAt')::timestamptz,coalesce(prior.created_by,actor_id),actor_id);
    end loop;
  end if;
  if op<>'note' then
    for snap in select value from jsonb_array_elements(snapshots) loop perform public.upsert_portfolio_snapshot_unchecked(snap); end loop;
  end if;
  if op='create' then insert into cash_movement_requests values(actor_id,retry_key,digest,payload); end if;
  return payload;
end $$;
revoke all on function public.write_cash_movement(text,uuid,text,int,jsonb,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.write_cash_movement(text,uuid,text,int,jsonb,jsonb,jsonb,uuid,text) to service_role;

-- Preflight and recovery tooling must precede activation in each environment.
alter table public.investment_accounts alter column purpose drop default;
create function public.default_cash_purpose() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  if new.purpose is null then
    new.purpose:=case when new.account_type='bank' then 'daily_expense' else 'investment' end;
  end if;
  return new;
end $$;
create trigger default_cash_purpose before insert on public.investment_accounts
  for each row execute function public.default_cash_purpose();

alter table public.investment_accounts add constraint fixed_cash_purpose check (
  purpose='education' or ((account_type<>'bank' or purpose='daily_expense')
    and (account_type<>'brokerage' or purpose='investment')));
drop index public.transactions_one_opening_balance_per_account;
create unique index transactions_one_opening_balance_per_account on public.transactions(account_id,currency)
  where transaction_type='opening_balance';

create table public.cash_movements (
  id uuid primary key, kind text not null check(kind in ('transfer','exchange')),
  trade_date date not null, notes text, version integer not null check(version>0),
  created_at timestamptz not null, updated_at timestamptz not null default now(),
  created_by uuid not null references public.app_users(id), updated_by uuid not null references public.app_users(id)
);
create table public.cash_movement_requests (
  actor uuid references public.app_users(id), request_key uuid, fingerprint text not null,
  result jsonb not null, primary key(actor,request_key)
);
alter table public.cash_movements enable row level security;
alter table public.cash_movement_requests enable row level security;
revoke all on public.cash_movements,public.cash_movement_requests from public,anon,authenticated,service_role;
grant select on public.cash_movements to service_role;
create trigger advance_ledger_write_revision before insert or update or delete on public.cash_movements
  for each statement execute function public.advance_ledger_write_revision();

alter table public.transactions
  add column movement_id uuid references public.cash_movements(id),
  add column movement_role text,
  add unique(movement_id,movement_role),
  drop constraint transactions_transaction_source_check,
  drop constraint transactions_generated_cash_leg_shape_check,
  add constraint transactions_source_shape check ((
    (transaction_source='movement' and movement_id is not null and movement_role is not null
      and linked_transaction_id is null and settlement_currency is null and settlement_amount is null
      and quantity is null and price is null and tax=0 and adjustment_direction is null and notes is null
      and ((movement_role='fee' and transaction_type='fee' and fee>0 and gross_amount is null)
        or (fee=0 and gross_amount is not null and gross_amount>0 and
          ((movement_role='debit' and transaction_type='withdrawal') or (movement_role='credit' and transaction_type='deposit')))))
    or (movement_id is null and movement_role is null and (transaction_source='manual'
      or (transaction_source='generated_cash_leg' and linked_transaction_id is not null
        and transaction_type in ('deposit','withdrawal') and quantity is null and price is null
        and fee=0 and tax=0 and adjustment_direction is null)))
  ) is true);

-- All financial writes already take the statement-level ledger revision lock.
create function public.check_cash_account() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare a investment_accounts; cash boolean;
begin
  if tg_table_name='investment_accounts' then
    if old.purpose='education' or new.purpose='education' or exists (
      select from transactions t join instruments i on i.id=t.instrument_id where t.account_id=new.id and
      ((new.account_type='bank' and i.asset_type<>'cash') or (new.account_type<>'bank' and
        ((i.asset_type='cash' and t.currency<>new.base_currency) or t.settlement_currency<>new.base_currency
         or exists(select from cash_movements m where m.id=t.movement_id and m.kind='exchange'))))
    ) then raise check_violation using message='Incompatible account history'; end if;
    return new;
  end if;
  if (old.movement_id is not null or new.movement_id is not null) and current_user='service_role' then
    raise insufficient_privilege using message='Use movement writer';
  end if;
  if tg_op='DELETE' then return old; end if;
  select * into strict a from investment_accounts where id=new.account_id for update;
  if a.purpose='education' and current_user<>'service_role' then return new; end if;
  select asset_type='cash' into strict cash from instruments where id=new.instrument_id;
  if a.purpose='education' or (a.account_type='bank' and not cash)
    or (a.account_type<>'bank' and ((cash and new.currency<>a.base_currency) or new.settlement_currency<>a.base_currency))
    or (cash and not exists(select from instruments where id=new.instrument_id and currency=new.currency))
    or (new.transaction_type='opening_balance' and a.account_type<>'bank' and exists(
      select from transactions where account_id=a.id and transaction_type='opening_balance' and id<>new.id))
  then raise check_violation using message='Ineligible cash or opening'; end if;
  return new;
end $$;
create trigger cash_account_history before update of account_type,base_currency,purpose on public.investment_accounts
  for each row execute function public.check_cash_account();
create trigger cash_account_entry before insert or update or delete on public.transactions
  for each row execute function public.check_cash_account();

do $$ begin
  if exists(select from transactions t join investment_accounts a on a.id=t.account_id join instruments i on i.id=t.instrument_id
    where a.purpose<>'education' and ((a.account_type='bank' and i.asset_type<>'cash')
      or (a.account_type<>'bank' and ((i.asset_type='cash' and t.currency<>a.base_currency) or t.settlement_currency<>a.base_currency))))
  then raise exception 'Review incompatible account history'; end if;
end $$;

create function public.check_cash_pair() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare key_id uuid;
begin
  if tg_table_name='cash_movements' then key_id:=new.id;
  else key_id:=coalesce(new.movement_id,old.movement_id); end if;
  if key_id is null then return null; end if;
  if exists(select from cash_movements where id=key_id) and not exists (
    select from cash_movements m join transactions d on d.movement_id=m.id and d.movement_role='debit'
    join transactions c on c.movement_id=m.id and c.movement_role='credit'
    join investment_accounts a on a.id=d.account_id join investment_accounts b on b.id=c.account_id
    left join transactions f on f.movement_id=m.id and f.movement_role='fee'
    where m.id=key_id and a.purpose<>'education' and b.purpose<>'education'
    and m.trade_date=d.trade_date and m.trade_date=c.trade_date and m.created_at=d.created_at and m.created_at=c.created_at
    and (f.id is null or (f.account_id=d.account_id and f.instrument_id=d.instrument_id and f.trade_date=m.trade_date and f.created_at=m.created_at))
    and (select count(*) from instruments where asset_type='cash' and id in(d.instrument_id,c.instrument_id)) =
      case when d.instrument_id=c.instrument_id then 1 else 2 end
    and ((m.kind='transfer' and a.id<>b.id and d.instrument_id=c.instrument_id and d.gross_amount=c.gross_amount)
      or (m.kind='exchange' and a.id=b.id and a.account_type='bank' and d.currency<>c.currency))
  ) then raise check_violation using message='Incomplete cash movement'; end if;
  return null;
end $$;
create constraint trigger cash_pair after insert or update on public.cash_movements
  deferrable initially deferred for each row execute function public.check_cash_pair();
create constraint trigger cash_children after insert or update or delete on public.transactions
  deferrable initially deferred for each row execute function public.check_cash_pair();

create function public.write_cash_movement(op text, actor_id uuid, expected_revision text, expected_version int,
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
        and currency=leg->>'currency') or (select count(*) from instruments where asset_type='cash' and currency=leg->>'currency')<>1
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

alter function public.export_ledger_backup(uuid) rename to export_ledger_backup_before_movements;
revoke all on function public.export_ledger_backup_before_movements(uuid) from public,anon,authenticated,service_role;
create function public.export_ledger_backup(excluded_job_run_id uuid default null) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
  select public.export_ledger_backup_before_movements(excluded_job_run_id)||jsonb_build_object(
    '_cash_movements','paired-v1',
    'cash_movements',coalesce((select jsonb_agg(to_jsonb(m) order by id) from cash_movements m),'[]'),
    'cash_movement_requests',coalesce((select jsonb_agg(to_jsonb(r) order by actor,request_key) from cash_movement_requests r),'[]'))
$$;
revoke all on function public.export_ledger_backup(uuid) from public,anon,authenticated;
grant execute on function public.export_ledger_backup(uuid) to service_role;

create function public.guard_cash_identity() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  if (old.asset_type='cash' or new.asset_type='cash') and
    (old.asset_type,old.currency) is distinct from (new.asset_type,new.currency)
    and exists(select from transactions where instrument_id=old.id) then
    raise check_violation using message='Cash identity is referenced by ledger history';
  end if;
  return new;
end $$;
create trigger guard_cash_identity before update of currency,asset_type on public.instruments
  for each row execute function public.guard_cash_identity();

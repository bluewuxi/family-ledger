-- Run as one transaction with writers stopped. Never reclassify existing mutual funds.
do $migration$
declare
  before_ids uuid[];
  after_ids uuid[];
begin
  lock table public.instruments in access exclusive mode;
  if exists (select from public.instruments where asset_type = 'mutual_fund') then
    raise exception 'Reconcile existing mutual funds before applying the conversion';
  end if;
  select array_agg(id order by id) into before_ids from public.instruments where asset_type = 'pie_fund';
  alter table public.instruments
    add column underlying_exchange text,
    add column price_publication_lag smallint not null default 0 check (price_publication_lag >= 0);
  update public.instruments set asset_type = 'mutual_fund' where asset_type = 'pie_fund';
  alter table public.instruments
    drop constraint instruments_asset_type_check,
    add constraint instruments_asset_type_check check (asset_type in ('stock','etf','mutual_fund','cash','bond','other')),
    add constraint instruments_underlying_exchange_check check (underlying_exchange is null or
      (asset_type = 'mutual_fund' and underlying_exchange in ('NASDAQ','NYSE_ARCA','LSE','NZX','SSE','SZSE')));
  select array_agg(id order by id) into after_ids from public.instruments where asset_type = 'mutual_fund';
  if before_ids is distinct from after_ids or exists (
    select from public.instruments where price_publication_lag <> 0 or underlying_exchange is not null
  ) then
    raise exception 'Unexpected instrument conversion';
  end if;
end
$migration$;

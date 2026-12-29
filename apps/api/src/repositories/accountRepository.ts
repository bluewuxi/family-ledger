import { scopeAccountQuery } from "../auth/accountAccessContext";
import { logDependencyError } from "../utils/errorLogging";
import type { CreateInvestmentAccountInput, InvestmentAccount, UpdateInvestmentAccountInput } from "@family-ledger/shared";
import { getSupabaseAdmin } from "../db/supabaseServer";

interface InvestmentAccountRow {
  id: string;
  name: string;
  broker: string | null;
  account_type: InvestmentAccount["accountType"];
  purpose: InvestmentAccount["purpose"];
  base_currency: InvestmentAccount["baseCurrency"];
  market_region: InvestmentAccount["marketRegion"];
  notes: string | null;
  trading_info: string | null;
  created_by_user_id: string | null;
  updated_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export class AccountNotFoundError extends Error {
  override readonly name = "AccountNotFoundError";
  constructor() {
    super("Account was not found.");
  }
}

export class AccountInUseError extends Error {
  override readonly name = "AccountInUseError";
  constructor() {
    super("Account cannot be deleted because it is used by transactions.");
  }
}

export async function listAccounts(): Promise<InvestmentAccount[]> {
  const supabase = await getSupabaseAdmin();
  const result = await scopeAccountQuery(supabase
    .from("investment_accounts")
    .select(accountSelect), "ledger", "id")
    .order("name", { ascending: true });

  if (result.error) {
    logDependencyError("accountRepository.listAccounts", result.error, []);
    throw new Error("Failed to list accounts.");
  }

  return (result.data as unknown as InvestmentAccountRow[]).map(mapAccountRow);
}

export async function listAccountsWithHistory(): Promise<InvestmentAccount[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await scopeAccountQuery(supabase.from("investment_accounts")
    .select(`${accountSelect}, transactions(id)`), "ledger", "id").order("name")
    .limit(1, { referencedTable: "transactions" });
  if (error) { logDependencyError("accountRepository.listAccountsWithHistory", error); throw new Error("Failed to list accounts."); }
  return (data as unknown as Array<InvestmentAccountRow & { transactions: { id: string }[] }>).map(row => ({ ...mapAccountRow(row), hasTransactions: row.transactions.length > 0 }));
}

export async function findAccountById(id: string): Promise<InvestmentAccount | null> {
  const supabase = await getSupabaseAdmin();
  const result = await scopeAccountQuery(supabase
    .from("investment_accounts")
    .select(accountSelect), "ledger", "id")
    .eq("id", id)
    .maybeSingle<InvestmentAccountRow>();

  if (result.error) {
    logDependencyError("accountRepository.findAccountById", result.error, []);
    throw new Error("Failed to find account.");
  }

  return result.data ? mapAccountRow(result.data) : null;
}

export async function createAccount(
  input: CreateInvestmentAccountInput,
  userId: string
): Promise<InvestmentAccount> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("investment_accounts")
    .insert({
      name: input.name,
      broker: input.broker ?? null,
      account_type: input.accountType,
      purpose: input.purpose ?? "investment",
      base_currency: input.baseCurrency,
      market_region: input.marketRegion,
      notes: input.notes ?? null,
      trading_info: input.tradingInfo ?? null,
      created_by_user_id: userId,
      updated_by_user_id: userId
    })
    .select(accountSelect)
    .single<InvestmentAccountRow>();

  if (error) {
    logDependencyError("accountRepository.createAccount", error, []);
    throw new Error("Failed to create account.");
  }

  return mapAccountRow(data);
}

export async function updateAccount(
  id: string,
  input: UpdateInvestmentAccountInput,
  userId: string
): Promise<InvestmentAccount> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("investment_accounts")
    .update({
      ...toAccountUpdateRow(input),
      updated_by_user_id: userId
    })
    .eq("id", id)
    .select(accountSelect)
    .maybeSingle<InvestmentAccountRow>();

  if (error) {
    logDependencyError("accountRepository.updateAccount", error, []);
    throw new Error("Failed to update account.");
  }

  if (!data) {
    throw new AccountNotFoundError();
  }

  return mapAccountRow(data);
}

export async function deleteAccount(id: string): Promise<void> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("investment_accounts")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle<{ id: string }>();

  if (error) {
    logDependencyError("accountRepository.deleteAccount", error, ["23503"]);
    if (error.code === "23503") {
      throw new AccountInUseError();
    }

    throw new Error("Failed to delete account.");
  }

  if (!data) {
    throw new AccountNotFoundError();
  }
}

export async function hasAccountTransactions(id: string): Promise<boolean> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await scopeAccountQuery(
    supabase.from("transactions").select("id"), "ledger", "account_id"
  ).eq("account_id", id).limit(1);

  if (error) {
    logDependencyError("accountRepository.hasAccountTransactions", error, []);
    throw new Error("Failed to check account transactions.");
  }

  return data.length > 0;
}

const accountSelect = [
  "id",
  "name",
  "broker",
  "account_type",
  "purpose",
  "base_currency",
  "market_region",
  "notes",
  "trading_info",
  "created_by_user_id",
  "updated_by_user_id",
  "created_at",
  "updated_at"
].join(", ");

function mapAccountRow(row: InvestmentAccountRow): InvestmentAccount {
  return {
    id: row.id,
    name: row.name,
    broker: row.broker,
    accountType: row.account_type,
    purpose: row.purpose ?? "investment",
    baseCurrency: row.base_currency,
    marketRegion: row.market_region,
    notes: row.notes,
    tradingInfo: row.trading_info,
    createdByUserId: row.created_by_user_id,
    updatedByUserId: row.updated_by_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toAccountUpdateRow(input: UpdateInvestmentAccountInput) {
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.broker !== undefined ? { broker: input.broker } : {}),
    ...(input.accountType !== undefined ? { account_type: input.accountType } : {}),
    ...(input.purpose !== undefined ? { purpose: input.purpose } : {}),
    ...(input.baseCurrency !== undefined ? { base_currency: input.baseCurrency } : {}),
    ...(input.marketRegion !== undefined ? { market_region: input.marketRegion } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    ...(input.tradingInfo !== undefined ? { trading_info: input.tradingInfo } : {})
  };
}

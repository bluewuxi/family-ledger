import { CashMovementDrawer } from "../components/CashMovementDrawer";
import { eligibleCash, type CashMovement, CURRENCY_CODES } from "@family-ledger/shared";
import { useUiLanguage } from "../i18n/LanguageProvider";
import { i18n } from "../i18n/instance";
import { getDisplayLocale, type UiLanguage } from "../i18n/language";
import { getInvestmentLabel } from "../i18n/investmentLabels";
import { describeUiError, translateUiError, type UiErrorContext, type UiErrorDescriptor } from "../i18n/uiErrors";
import { InvestmentMessageError, translateInvestmentMessage, type InvestmentMessage } from "../i18n/investmentMessages";
import { formatCalendarDate } from "../lib/timeFormat";
import { useEditDismissal } from "../lib/useEditDismissal";
import { useEventCallback } from "../lib/useEventCallback";
import { observeAsync } from "../lib/observeAsync";
import { useSearchParams } from "react-router-dom";
import { DatePresets } from "../components/cashflow/DatePresets";
import { Fragment, type FormEvent, type KeyboardEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Eraser, Eye, Filter, Plus, RefreshCw, Save, Trash2, X } from "lucide-react";
import {
  ADJUSTMENT_DIRECTIONS,
  TRANSACTION_TYPES,
  getAppBusinessDate,
  type AdjustmentDirection,
  type AuthenticatedUser,
  type CreateInvestmentTransactionInput,
  type TransactionBalancesResponse,
  type Instrument,
  type InvestmentAccount,
  type InvestmentTransaction,
  type TransactionType,
  type TransactionsResponse,
  type TransactionSortBy,
  type TransactionSortDirection,
} from "@family-ledger/shared";
import { Drawer } from "../components/Drawer";
import { PageTitle } from "../components/PageTitle";
import { ApiClientError, apiDelete, apiGet, apiPost, apiPut } from "../lib/apiClient";
import { addDecimalStrings, compareDecimalStrings, multiplyDecimalStrings, normalizeDecimalString, toScaledBigInt, fromScaledBigInt } from "../lib/transactionDecimal";
import { formatDisplayAmount } from "../lib/numberFormat";
import { isInteractiveRowTarget, isRowActivationKey } from "../lib/tableInteraction";
import { validateTransactionBalances, TransactionBalanceError } from "../lib/transactionBalances";

interface AccountsResponse {
  user: AuthenticatedUser;
  accounts: InvestmentAccount[];
}

interface InstrumentsResponse {
  instruments: Instrument[];
}

type HoldingsResponse = TransactionBalancesResponse;

interface TransactionResponse {
  transaction: InvestmentTransaction;
}

interface DeleteTransactionResponse {
  deleted: boolean;
}

interface TransactionFormState {
  accountId: string;
  instrumentId: string;
  transactionType: TransactionType;
  tradeDate: string;
  settlementDate: string;
  quantity: string;
  price: string;
  grossAmount: string;
  fee: string;
  tax: string;
  adjustmentDirection: AdjustmentDirection;
  notes: string;
}

interface TransactionFilters {
  kind?:string; currency?:string;
  from: string;
  to: string;
  accountId: string;
  instrumentId: string;
  transactionType: "" | TransactionType;
}

type DrawerMode = "create" | "view" | "modify";



const emptyFilters: TransactionFilters = { from: "", to: "", accountId: "", instrumentId: "", transactionType: "" };
const editableTransactionTypes = [...TRANSACTION_TYPES.filter((transactionType) => transactionType !== "tax" && transactionType !== "opening_balance"), "opening_balance" as const];
const bankCashTransactionTypes: TransactionType[] = ["deposit", "withdrawal", "interest", "adjustment", "opening_balance"];

export function TransactionsPage() {
  const { language } = useUiLanguage();
  const t = i18n.getFixedT(language, "transactions");
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [accounts, setAccounts] = useState<InvestmentAccount[]>([]);
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [transactions, setTransactions] = useState<InvestmentTransaction[]>([]);
  const [holdingsSummary, setHoldingsSummary] = useState<TransactionBalancesResponse | null>(null);
  const requestSequence = useRef(0);
  const balanceSequence = useRef(0);
  const createIntent = useRef<{ key: string; payload: string } | null>(null);
  const referenceData = useRef<{ accounts: InvestmentAccount[]; instruments: Instrument[] } | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [balanceError, setBalanceError] = useState<TransactionError | null>(null);
const fetchPageData = useEventCallback(async function(nextFilters: TransactionFilters, nextOffset: number, nextLimit: number, nextSortBy: TransactionSortBy, nextDirection: TransactionSortDirection) {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError(null);

    try {
      const transactionRequest = apiGet<TransactionsResponse>(
        `/transactions?${toQuery({ ...nextFilters, limit: nextLimit, offset: nextOffset,
          sortBy: nextSortBy, sortDirection: nextDirection,
          excludeGeneratedCashLegs: "true", includeLinkedCashLegs: "true" })}`
      );
      const [transactionData, references] = await Promise.all([
        transactionRequest,
        referenceData.current ? Promise.resolve(referenceData.current) : Promise.all([
          apiGet<AccountsResponse>("/accounts"), apiGet<InstrumentsResponse>("/instruments")
        ]).then(([accountData, instrumentData]) => ({ accounts: accountData.accounts, instruments: instrumentData.instruments }))
      ]);
      if (requestId !== requestSequence.current) return;
      if (nextOffset > 0 && transactionData.pagination.total <= nextOffset) {
        const lastOffset = Math.max(0, Math.ceil(transactionData.pagination.total / nextLimit) - 1) * nextLimit;
        await loadPageData(nextFilters, lastOffset, nextLimit, nextSortBy, nextDirection);
        return;
      }
      setAppliedFilters(nextFilters);
      setOffset(nextOffset);
      setPageSize(nextLimit);
      setSortBy(nextSortBy);
      setSortDirection(nextDirection);
      setTotal(transactionData.pagination.total);
      setUser(transactionData.user);
      setTransactions(transactionData.transactions);
      setCashLegs(transactionData.linkedCashLegs ?? []);

      referenceData.current = references;
      setAccounts(references.accounts);
      setInstruments(references.instruments);
      setExpandedTransactionIds(new Set());
    } catch (requestError) {
      if (requestId === requestSequence.current) setError(toTransactionError(requestError, "investmentRead"));
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  });
  useEffect(() => { observeAsync(loadBalances()); const balances = balanceSequence; const requests = requestSequence; return () => { balances.current++; requests.current++; }; }, []);
  async function loadBalances() {
    const id = ++balanceSequence.current;
    setBalanceLoading(true); setBalanceError(null); setHoldingsSummary(null);
    try {
      const data = await apiGet<HoldingsResponse>("/transactions/balances");
      validateTransactionBalances(data);
      if (id === balanceSequence.current) setHoldingsSummary(data);
    } catch (failure) { if (id === balanceSequence.current) setBalanceError(toTransactionError(failure, "investmentRead")); }
    finally { if (id === balanceSequence.current) setBalanceLoading(false); }
  }
  const createMenuRef = useRef<HTMLDivElement>(null);
  const [appliedFilters, setAppliedFilters] = useState<TransactionFilters>(emptyFilters);
  const [pageSize, setPageSize] = useState(50);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState<TransactionSortBy>("tradeDate");
  const [sortDirection, setSortDirection] = useState<TransactionSortDirection>("desc");
  const [cashLegs, setCashLegs] = useState<InvestmentTransaction[]>([]);
  const [movement,setMovement]=useState<{kind:CashMovement["kind"];initial?:CashMovement}|null>(null);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [filters, setFilters] = useState<TransactionFilters>(emptyFilters);
  const [form, setForm] = useState<TransactionFormState>(() => emptyForm());
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>("create");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expandedTransactionIds, setExpandedTransactionIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<TransactionError | null>(null);

  const isAdmin = user?.role === "admin";
  const eligibleInstruments = useMemo(
    () => instruments.filter((instrument) => isCompatibleInstrument(form.transactionType, instrument) && instrument.active !== false && (instrument.assetType !== "cash" || instrument.currency === accounts.find(a => a.id === form.accountId)?.baseCurrency)),
    [form.transactionType, instruments, accounts, form.accountId]
  );
  const accountNames = useMemo(() => new Map(accounts.map((account) => [account.id, account.name])), [accounts]);
  const instrumentNames = useMemo(
    () => new Map(instruments.map((instrument) => [instrument.id, formatInstrument(instrument)])),
    [instruments]
  );
  const selectedAccount = accounts.find((account) => account.id === form.accountId);
  const isBankCashAccount = selectedAccount?.accountType === "bank";
  const bankCashInstruments = useMemo(
    () => (selectedAccount ? instruments.filter(i=>eligibleCash(selectedAccount,instruments).includes(i) ||
      (editingTransactionId!==null && i.id===form.instrumentId && i.assetType==="cash")) : []),
    [selectedAccount, instruments, editingTransactionId, form.instrumentId]
  );
  const bankCashInstrument = bankCashInstruments.find(i => i.id === form.instrumentId)
    ?? bankCashInstruments.find(i => i.currency === selectedAccount?.baseCurrency) ?? bankCashInstruments[0];
  const bankCashInstrumentError = isBankCashAccount
    ? getBankCashInstrumentError(selectedAccount, bankCashInstrument ? [bankCashInstrument] : [])
    : null;
  const selectedInstrument = instruments.find((instrument) => instrument.id === form.instrumentId);
  const editingTransaction = transactions.find((transaction) => transaction.id === editingTransactionId);
  const accountCashInstruments = useMemo(
    () => (selectedAccount ? getBankCashInstruments(selectedAccount, instruments) : []),
    [selectedAccount, instruments]
  );
  const accountCashInstrument = isBankCashAccount ? bankCashInstrument ?? null : accountCashInstruments.length === 1 ? accountCashInstruments[0] : null;
  const tradeAvailability = getTradeAvailability({
    form,
    holdingsSummary,
    selectedAccount,
    selectedInstrument,
    accountCashInstrument,
    editingTransaction
  }, language);
  const bankCashBalance =
    isBankCashAccount && bankCashInstrument
      ? findCashBalance(holdingsSummary, selectedAccount.id, bankCashInstrument.id)
      : null;
  const transactionTypeOptions = getTransactionTypeOptions(isBankCashAccount, form.transactionType);

  const drawerTitle = `${drawerMode === "create" ? t("createTitle") : drawerMode === "modify" ? t("editTitle") : t("detailTitle")}${
    selectedAccount ? ` - ${selectedAccount.name}` : ""
  }`;
  const isDrawerReadOnly = drawerMode === "view";
  const linkedCashLegs = useMemo(
    () =>
      new Map(
        cashLegs
          .filter((transaction) => transaction.transactionSource === "generated_cash_leg" && transaction.linkedTransactionId)
          .map((transaction) => [transaction.linkedTransactionId as string, transaction])
      ),
    [cashLegs]
  );
  const visibleTransactions = transactions;

  useEffect(() => {
    if (!createMenuOpen) return;
    const closeOnOutside = (event: globalThis.MouseEvent) => {
      if (!createMenuRef.current?.contains(event.target as Node)) setCreateMenuOpen(false);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setCreateMenuOpen(false);
        createMenuRef.current?.querySelector("button")?.focus();
      }
    };
    createMenuRef.current?.querySelector<HTMLButtonElement>(".transaction-account-menu button")?.focus();
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);

  return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [createMenuOpen]);

  useEffect(() => {
    const p = new URLSearchParams(search);
    const restored: TransactionFilters = {kind:p.get("kind")??"",currency:p.get("currency")??"", from:p.get("from") ?? "", to:p.get("to") ?? "", accountId:p.get("accountId") ?? "", instrumentId:p.get("instrumentId") ?? "", transactionType:(TRANSACTION_TYPES as readonly string[]).includes(p.get("transactionType") ?? "") ? p.get("transactionType") as TransactionType : "" };
    const limit = [20,50,100].includes(Number(p.get("limit"))) ? Number(p.get("limit")) : 50;
    const start = Number(p.get("offset") ?? 0);
    const order = ["tradeDate", "settlementDate", "instrument", "transactionType"].includes(p.get("sortBy") ?? "") ? p.get("sortBy") as TransactionSortBy : "tradeDate";
    setFilters(restored);
    observeAsync(fetchPageData(restored, Number.isSafeInteger(start) && start >= 0 ? start : 0, limit, order, p.get("sortDirection") === "asc" ? "asc" : "desc"));
  }, [search, fetchPageData]);

  useEffect(() => {
    if (!isBankCashAccount || editingTransactionId) {
      return;
    }

    const nextTransactionType = bankCashTransactionTypes.includes(form.transactionType)
      ? form.transactionType
      : "deposit";
    const nextInstrumentId = bankCashInstrument?.id ?? "";

    if (form.transactionType === nextTransactionType && form.instrumentId === nextInstrumentId) {
      return;
    }

    setForm((current) => ({
      ...current,
      transactionType: bankCashTransactionTypes.includes(current.transactionType) ? current.transactionType : nextTransactionType,
      instrumentId: nextInstrumentId,
      quantity: "",
      price: "",
      fee: "",
      tax: ""
    }));
  }, [editingTransactionId,bankCashInstrument, form.instrumentId, form.transactionType, isBankCashAccount]);

  async function loadPageData(nextFilters = appliedFilters, nextOffset = offset, nextLimit = pageSize, nextSortBy = sortBy, nextDirection = sortDirection) {
    const next = toQuery({ ...nextFilters, limit:nextLimit, offset:nextOffset, sortBy:nextSortBy, sortDirection:nextDirection });
    if (next === search) await fetchPageData(nextFilters, nextOffset, nextLimit, nextSortBy, nextDirection);
    else setSearchParams(next);
  }


  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!event.currentTarget.checkValidity()) { setError({ kind:"transaction", key:"invalidForm" }); return; }
    if (isDrawerReadOnly) {
      return;
    }

    if (balanceLoading || !holdingsSummary) { setError({kind:"transaction", key:"balanceNotReady"}); return; }
    setSaving(true);
    setError(null);

    try {
      if (bankCashInstrumentError) {
        throw new InvestmentMessageError(bankCashInstrumentError);
      }

      const selectedInstrument = instruments.find((instrument) => instrument.id === form.instrumentId);

      if (!selectedInstrument) {
        throw new InvestmentMessageError({kind:"transaction", key:"selectInstrument"});
      }

      const payload = toTransactionInput(form, selectedInstrument);
      if (!editingTransactionId) {
        const serialized = JSON.stringify(payload);
        if (createIntent.current && createIntent.current.payload !== serialized) {
          throw new InvestmentMessageError({kind:"transaction", key:"unresolved"});
        }
      }
      const existingTransaction = transactions.find((transaction) => transaction.id === editingTransactionId);
      const tradeAvailabilityError = getTradeAvailability({
        form,
        holdingsSummary,
        selectedAccount,
        selectedInstrument,
        accountCashInstrument,
        editingTransaction
      }, language).error;

      if (tradeAvailabilityError && !createIntent.current) {
        throw new InvestmentMessageError(tradeAvailabilityError);
      }

      if (existingTransaction && isValuationImpactingFormChange(existingTransaction, payload)) {
        const confirmed = window.confirm(t("confirmUpdate"));

        if (!confirmed) {
          return;
        }
      }

      if (!editingTransactionId) createIntent.current ??= { key: crypto.randomUUID(), payload: JSON.stringify(payload) };
      const data = editingTransactionId
        ? await apiPut<TransactionResponse>(`/transactions/${editingTransactionId}`, payload)
        : await apiPost<TransactionResponse>("/transactions", payload, createIntent.current!.key);

      void data;
      createIntent.current = null;
      observeAsync(loadBalances());
      await loadPageData();
      closeDrawer();
    } catch (requestError) {
      if (requestError instanceof ApiClientError && requestError.status === 400 && requestError.code === "VALIDATION_ERROR") createIntent.current = null;
      setError(toTransactionError(requestError, "transactionSave"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(transaction: InvestmentTransaction) {
    const label = `${transaction.tradeDate} ${getInvestmentLabel("transactionType", transaction.transactionType, language)} ${instrumentNames.get(transaction.instrumentId) ?? ""}`;
    if (transaction.transactionSource === "generated_cash_leg") {
      setError({kind:"transaction", key:"generatedReadOnly"});
      return;
    }

    if (!window.confirm(t("confirmDelete", {label}))) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await apiDelete<DeleteTransactionResponse>(`/transactions/${transaction.id}`);
      observeAsync(loadBalances());
      await loadPageData();

      if (editingTransactionId === transaction.id) {
        closeDrawer();
      }
    } catch (requestError) {
      setError(toTransactionError(requestError, "transactionDelete"));
    } finally {
      setSaving(false);
    }
  }

  function startCreate(accountId: string) {
    setError(null);
    setCreateMenuOpen(false);
    const account = accounts.find((item) => item.id === accountId);
    const isBankAccount = account?.accountType === "bank";
    const matchingCashInstruments = account ? getBankCashInstruments(account, instruments) : [];
    const matchingCashInstrument = matchingCashInstruments.length === 1 ? matchingCashInstruments[0] : null;

    setEditingTransactionId(null);
    setDrawerMode("create");
    setForm(emptyForm(accountId, isBankAccount ? "deposit" : "buy", matchingCashInstrument?.id ?? ""));
    setDrawerOpen(true);
  }

  function startDetail(transaction: InvestmentTransaction) {
    if (transaction.movement) {
      setMovement({kind:transaction.movement.kind,initial:transaction.movement});
      return;
    }
    setError(null);
    setEditingTransactionId(transaction.id);
    setDrawerMode(isAdmin && transaction.transactionSource === "manual" ? "modify" : "view");
    setForm({
      accountId: transaction.accountId,
      instrumentId: transaction.instrumentId,
      transactionType: transaction.transactionType,
      tradeDate: transaction.tradeDate,
      settlementDate: transaction.settlementDate ?? "",
      quantity: toFormDecimal(transaction.quantity),
      price: toFormDecimal(transaction.price),
      grossAmount: toFormDecimal(transaction.grossAmount),
      fee: toFormDecimal(transaction.fee) === "0" ? "" : toFormDecimal(transaction.fee),
      tax: toFormDecimal(transaction.tax) === "0" ? "" : toFormDecimal(transaction.tax),
      adjustmentDirection: transaction.adjustmentDirection ?? "increase",
      notes: transaction.notes ?? ""
    });
    setDrawerOpen(true);
  }

  function changeTransactionType(transactionType: TransactionType) {
    const nextTransactionType = isBankCashAccount && !bankCashTransactionTypes.includes(transactionType)
      ? "deposit"
      : transactionType;
    const isOpeningType = nextTransactionType === "opening_position" || nextTransactionType === "opening_balance";

    setForm({
      ...form,
      transactionType: nextTransactionType,
      instrumentId: isBankCashAccount ? bankCashInstrument?.id ?? "" : "",
      settlementDate: isOpeningType ? "" : form.settlementDate || getAppBusinessDate(),
      quantity: "",
      price: "",
      grossAmount: "",
      fee: "",
      tax: "",
      adjustmentDirection: "increase"
    });
  }

  function closeDrawer() {
    if (createIntent.current && !window.confirm(t("confirmClose"))) return;
    createIntent.current = null;
    setDrawerOpen(false);
    setEditingTransactionId(null);
    setDrawerMode("create");
    setForm(emptyForm(filters.accountId));
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    observeAsync(loadPageData(filters, 0));
  }

  function clearFilters() {
    setFilters(emptyFilters);
    observeAsync(loadPageData(emptyFilters, 0));
  }

  function sortHeader(key: TransactionSortBy, label: string) {
    const active = sortBy === key;
    return <th aria-sort={active ? (sortDirection === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="transaction-sort-header" disabled={loading || saving}
        onClick={() => observeAsync(loadPageData(appliedFilters, 0, pageSize, key, active && sortDirection === "asc" ? "desc" : "asc"))}>
        {label}<span className={active && sortDirection === "asc" ? "active-sort-arrow" : ""}>↑</span>
        <span className={active && sortDirection === "desc" ? "active-sort-arrow" : ""}>↓</span>
      </button>
    </th>;
  }

  function toggleLinkedCashLeg(transactionId: string) {
    setExpandedTransactionIds((current) => {
      const next = new Set(current);

      if (next.has(transactionId)) {
        next.delete(transactionId);
      } else {
        next.add(transactionId);
      }

      return next;
    });
  }

  const isTrade = form.transactionType === "buy" || form.transactionType === "sell";
  const isOpeningPosition = form.transactionType === "opening_position";
  const isOpeningTransaction = form.transactionType === "opening_position" || form.transactionType === "opening_balance";
  const hasGrossAmount = [
    "opening_position",
    "opening_balance",
    "dividend",
    "deposit",
    "withdrawal",
    "interest",
    "adjustment"
  ].includes(form.transactionType);
  const hasFee = isTrade || form.transactionType === "fee";
  const hasTax = isTrade || form.transactionType === "dividend" || form.transactionType === "tax";
  const saveDisabled =
    saving ||
    !form.accountId ||
    accounts.length === 0 ||
    (eligibleInstruments.length === 0 && !(editingTransactionId && selectedInstrument?.active === false)) ||
    Boolean(bankCashInstrumentError) ||
    Boolean(tradeAvailability.error) || balanceLoading || !holdingsSummary;

  const requestDismiss = useEditDismissal(drawerOpen, saving, form, closeDrawer);

  return (
    <section>
      <header className="page-header account-header">
        <div>
          <PageTitle route="/transactions">{t("title")}</PageTitle>
          <p>{t("subtitle")}</p>
        </div>
        <div className="header-actions">
          {isAdmin && <button type="button" className="secondary-button" onClick={()=>setMovement({kind:"transfer"})}>{t("transfer")}</button>}
          {isAdmin && accounts.some(a=>a.accountType==="bank") && <button type="button" className="secondary-button" onClick={()=>setMovement({kind:"exchange"})}>{t("exchange")}</button>}
          {isAdmin ? (
            <div className="transaction-create-menu" ref={createMenuRef}>
              <button className="primary-button" type="button" aria-expanded={createMenuOpen}
                onClick={() => appliedFilters.accountId ? startCreate(appliedFilters.accountId) : setCreateMenuOpen(!createMenuOpen)} disabled={loading || saving || accounts.length === 0}>
                <Plus size={17} aria-hidden="true" /><span>{t("create")}</span><ChevronDown size={17} aria-hidden="true" />
              </button>
              {createMenuOpen ? <div className="transaction-account-menu">
                {accounts.map((account) => <button type="button" key={account.id} onClick={() => startCreate(account.id)}>{account.name}</button>)}
              </div> : null}
            </div>
          ) : null}
          <button className="secondary-button" type="button" aria-label={t("refresh")} title={t("refresh")}
            onClick={() => observeAsync(loadPageData())} disabled={loading || saving}>
            <RefreshCw size={17} aria-hidden="true" />
            <span>{t("refresh")}</span>
          </button>
        </div>
      </header>

      {error && !drawerOpen ? <p className="form-error" role="alert">{renderTransactionError(error, language)}</p> : null}

      {!isAdmin && !loading && user ? (
        <p className="readonly-note">{t("readOnly")}</p>
      ) : null}

      <DatePresets labels={{ aria:t("datePresets"), month:t("thisMonth"), previous:t("previousMonth"), year:t("thisYear") }} onChange={range => setFilters(old => ({...old,...range}))} /><form className="filter-bar transaction-filter-bar" onSubmit={submitFilters}>
        <label>{t("movementKind")}<select value={filters.kind??""} onChange={e=>setFilters({...filters,kind:e.target.value})}>
          <option value="">—</option><option value="transfer">{t("transfer")}</option><option value="exchange">{t("exchange")}</option></select></label>
        <label>{t("currency")}<select value={filters.currency??""} onChange={e=>setFilters({...filters,currency:e.target.value})}>
          <option value="">—</option>{CURRENCY_CODES.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>{t("account")}
          <select value={filters.accountId} onChange={(event) => setFilters({ ...filters, accountId: event.target.value })}>
            <option value="">{t("allAccounts")}</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
        </label>
        <label>
          {t("startDate")}
          <input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
        </label>
        <label>
          {t("endDate")}
          <input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
        </label>
        <label className="transaction-instrument-filter">
          {t("instrument")}
          <select value={filters.instrumentId} onChange={(event) => setFilters({ ...filters, instrumentId: event.target.value })}>
            <option value="">{t("all")}</option>
            {instruments.map((instrument) => (
              <option key={instrument.id} value={instrument.id}>
                {formatInstrument(instrument)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("type")}
          <select
            value={filters.transactionType}
            onChange={(event) => setFilters({ ...filters, transactionType: event.target.value as "" | TransactionType })}
          >
            <option value="">{t("all")}</option>
            {TRANSACTION_TYPES.map((transactionType) => (
              <option key={transactionType} value={transactionType}>
                {getInvestmentLabel("transactionType", transactionType, language)}
              </option>
            ))}
          </select>
        </label>
        <div className="filter-actions">
          <button className="secondary-button" type="submit" disabled={loading}>
            <Filter size={17} aria-hidden="true" />
            <span>{t("search")}</span>
          </button>
          <button className="secondary-button" type="button" onClick={clearFilters} disabled={loading}>
            <Eraser size={17} aria-hidden="true" />
            <span>{t("reset")}</span>
          </button>
        </div>
      </form>

      <div className="table-wrap">
        <table className="transaction-table">
          <thead>
            <tr>
              <th className="transaction-expand-column"></th>
              {sortHeader("tradeDate", t("tradeDate"))}
              <th>{t("account")}</th>
              {sortHeader("transactionType", t("type"))}
              <th className="numeric-cell">{t("amountCurrency")}</th>
              {sortHeader("instrument", t("instrument"))}
              <th className="numeric-cell">{t("quantity")}</th>
              <th className="numeric-cell">{t("executionPrice")}</th>
              {sortHeader("settlementDate", t("settlementDate"))}
              <th>{t("settlement")}</th>
              <th>{t("notes")}</th>
              <th>{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={12}>{t("loadingTransactions")}</td>
              </tr>
            ) : visibleTransactions.length === 0 ? (
              <tr>
                <td colSpan={12}>{t("empty")}</td>
              </tr>
            ) : (
              visibleTransactions.map((transaction) => {
                const linkedCashLeg = linkedCashLegs.get(transaction.id);
                const isExpanded = expandedTransactionIds.has(transaction.id);

                return (
                  <Fragment key={transaction.id}>
                    {renderTransactionRow({
                      transaction,
                      accountNames,
                      instrumentNames,
                      isAdmin,
                      saving,
                      editingTransactionId,
                      linkedCashLeg,
                      isExpanded,
                      onToggleLinkedCashLeg: toggleLinkedCashLeg,
                      onDetail: startDetail,
                      onDelete: handleDelete
                    }, language)}
                    {linkedCashLeg && isExpanded
                      ? renderTransactionRow({
                          transaction: linkedCashLeg,
                          accountNames,
                          instrumentNames,
                          isAdmin,
                          saving,
                          editingTransactionId,
                          linkedCashLeg: undefined,
                          isExpanded: false,
                          onToggleLinkedCashLeg: toggleLinkedCashLeg,
                          onDetail: startDetail,
                          onDelete: handleDelete,
                          isChildRow: true
                        }, language)
                      : null}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="transaction-pagination">
        <span>{t("pagination", {count:total, page:Math.floor(offset / pageSize)+1, pages:Math.max(1,Math.ceil(total/pageSize))})}</span>
        <label>{t("perPage")} <select value={pageSize} disabled={loading || saving}
          onChange={(event) => observeAsync(loadPageData(appliedFilters, 0, Number(event.target.value)))}>
          {[20, 50, 100].map((size) => <option key={size} value={size}>{size} {t("records")}</option>)}
        </select></label>
        <button type="button" className="secondary-button" disabled={loading || saving || offset === 0}
          onClick={() => observeAsync(loadPageData(appliedFilters, Math.max(0, offset - pageSize)))}>{t("previous")}</button>
        <button type="button" className="secondary-button" disabled={loading || saving || offset + pageSize >= total}
          onClick={() => observeAsync(loadPageData(appliedFilters, offset + pageSize))}>{t("next")}</button>
      </div>

      {movement && <CashMovementDrawer readOnly={!isAdmin} {...movement} accounts={accounts} instruments={instruments}
        close={()=>setMovement(null)} refresh={()=>{observeAsync(loadBalances());observeAsync(loadPageData());}}/>}
      <Drawer
        open={drawerOpen}
        title={drawerTitle}
        subtitle={t("cashHelp")}
        busy={saving}
        onClose={requestDismiss}
        footer={
          <>
          {balanceError ? <p className="form-error">{t("balanceFailure")}{renderTransactionError(balanceError, language)} <button type="button" className="text-button" onClick={() => observeAsync(loadBalances())}>{t("retry")}</button></p> : null}
      {error ? <p className="form-error transaction-save-error" role="alert">{renderTransactionError(error, language)}</p> : null}
          {drawerMode === "view" ? (
            <button className="secondary-button" type="button" onClick={requestDismiss}>
              <X size={17} aria-hidden="true" />
              <span>{t("close")}</span>
            </button>
          ) : (
            <>
              <button
                className="primary-button"
                type="submit"
                form="transaction-drawer-form"
                disabled={saveDisabled}
              >
                <Save size={17} aria-hidden="true" />
                <span>{saving ? t("saving") : editingTransactionId ? t("saveChanges") : t("create")}</span>
              </button>
              <button className="secondary-button" type="button" onClick={requestDismiss} disabled={saving}>
                <X size={17} aria-hidden="true" />
                <span>{t("cancel")}</span>
              </button>
            </>
          )}
          </>
        }
      >

        <form noValidate className="transaction-form drawer-form" id="transaction-drawer-form" onSubmit={(...args) => observeAsync((handleSubmit)(...args))}>
          {isTrade && <p className="spending-hint">{t("amountHelp")}</p>}
          {editingTransactionId && drawerMode === "modify" ? (
            <p className="form-warning transaction-edit-warning">
              {t("editHelp")}
            </p>
          ) : null}

          <label>
            {t("transactionType")}
            <select
              value={form.transactionType}
              onChange={(event) => changeTransactionType(event.target.value as TransactionType)}
              disabled={Boolean(editingTransactionId) || isDrawerReadOnly}
            >
              {form.transactionType === "tax" ? (
                <option value="tax" disabled>
                  {getInvestmentLabel("transactionType", "tax", language)}
                </option>
              ) : null}
              {transactionTypeOptions.map((transactionType) => (
                <option key={transactionType} value={transactionType}>
                  {getInvestmentLabel("transactionType", transactionType, language)}
                </option>
              ))}
            </select>
          </label>

          <label className="transaction-instrument-field">
            {t("investmentInstrument")}
            {isBankCashAccount ? (
              <select value={form.instrumentId} disabled={drawerMode === "view"} onChange={event => setForm({...form,instrumentId:event.target.value})}>
                {bankCashInstruments.map(i => <option key={i.id} value={i.id}>{i.currency}</option>)}
              </select>
            ) : (
              <select
                value={form.instrumentId}
                onChange={(event) => setForm({ ...form, instrumentId: event.target.value })}
                disabled={isDrawerReadOnly}
                required
              >
                <option value="">{t("chooseInstrument")}</option>
                {selectedInstrument?.active === false && editingTransactionId ? <option value={selectedInstrument.id} disabled>{formatInstrument(selectedInstrument)}{t("inactive")}</option> : null}
                {eligibleInstruments.map((instrument) => (
                  <option key={instrument.id} value={instrument.id}>
                    {formatInstrument(instrument)}
                  </option>
                ))}
              </select>
            )}
            {!balanceLoading && holdingsSummary && tradeAvailability.label ? (
              <span className={tradeAvailability.error ? "transaction-availability-label has-error" : "transaction-availability-label"}>
                {tradeAvailability.label}
                {tradeAvailability.error ? ` ${translateInvestmentMessage(tradeAvailability.error, language)}` : ""}
              </span>
            ) : null}
          </label>

          {isBankCashAccount ? (
            <div className="bank-cash-balance-panel wide-field">
              <span>{t("balance")}{balanceLoading ? t("loading") : !holdingsSummary ? "--" : `${bankCashInstrument?.currency ?? "-"} ${bankCashBalance ? formatDisplayAmount(bankCashBalance.quantity, getDisplayLocale(language)) : "--"}`}</span>
              {bankCashInstrumentError ? <span className="bank-cash-balance-warning">{translateInvestmentMessage(bankCashInstrumentError, language)}</span> : null}
              {bankCashBalance?.warnings.includes("NEGATIVE_POSITION") ? (
                <span className="bank-cash-balance-warning">{t("negativeCash")}</span>
              ) : null}
            </div>
          ) : null}
          {tradeAvailability.error && !tradeAvailability.label ? <p className="form-error wide-field" role="alert">{translateInvestmentMessage(tradeAvailability.error, language)}</p> : null}

          <label>
            {isOpeningTransaction ? t("openingDate") : t("tradeDate")}
            <input
              type="date"
              value={form.tradeDate}
              onChange={(event) => setForm({ ...form, tradeDate: event.target.value })}
              disabled={isDrawerReadOnly}
              required
            />
          </label>

          {!isOpeningTransaction ? (
            <label>
              {t("settlementDate")}
              <input
                type="date"
                value={form.settlementDate}
                onChange={(event) => setForm({ ...form, settlementDate: event.target.value })}
                disabled={isDrawerReadOnly}
              />
            </label>
          ) : null}

          <label>
            {t("currency")}
            <input className="readonly-display-input" value={selectedInstrument?.currency ?? "-"} disabled />
          </label>

          {balanceLoading ? <p role="status">{t("loadingBalances")}</p> : null}
          {isTrade ? (
            <label>
              {t("settlementCurrency")}
              <input className="readonly-display-input" value={selectedAccount?.baseCurrency ?? "-"} disabled />
            </label>
          ) : null}

          {isTrade || isOpeningPosition ? (
            <label>
              {t("quantity")}
              <input
                value={form.quantity}
                onChange={(event) => setForm({ ...form, quantity: event.target.value })}
                placeholder="0.0000000000"
                disabled={isDrawerReadOnly}
                required
              />
            </label>
          ) : null}

          {isTrade ? (
            <>
              <label>
                {t("unitPrice")}
                <input
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  placeholder="0.0000000000"
                  disabled={isDrawerReadOnly}
                  required
                />
              </label>
              <label>
                {t("grossAmount")}
                <input className="readonly-display-input" value={t("calculated")} disabled />
              </label>
            </>
          ) : null}

          {hasGrossAmount ? (
            <label>
              {t("amount")}
              <input
                value={form.grossAmount}
                onChange={(event) => setForm({ ...form, grossAmount: event.target.value })}
                placeholder="0.000000"
                disabled={isDrawerReadOnly}
                required
              />
            </label>
          ) : null}

          {hasFee ? (
            <label>
              {t("fee")}
              <input
                value={form.fee}
                onChange={(event) => setForm({ ...form, fee: event.target.value })}
                placeholder={form.transactionType === "fee" ? t("required") : t("optional")}
                disabled={isDrawerReadOnly}
                required={form.transactionType === "fee"}
              />
            </label>
          ) : null}

          {hasTax ? (
            <label>
              {t("tax")}
              <input
                value={form.tax}
                onChange={(event) => setForm({ ...form, tax: event.target.value })}
                placeholder={form.transactionType === "tax" ? t("required") : t("optional")}
                disabled={isDrawerReadOnly}
                required={form.transactionType === "tax"}
              />
            </label>
          ) : null}

          {form.transactionType === "adjustment" ? (
            <label>
              {t("direction")}
              <select
                value={form.adjustmentDirection}
                onChange={(event) => setForm({ ...form, adjustmentDirection: event.target.value as AdjustmentDirection })}
                disabled={isDrawerReadOnly}
              >
                {ADJUSTMENT_DIRECTIONS.map((direction) => (
                  <option key={direction} value={direction}>
                    {getInvestmentLabel("adjustmentDirection", direction, language)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="wide-field">
            {t("notes")}
            <textarea
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
              placeholder={t("optional")}
              rows={2}
              disabled={isDrawerReadOnly}
            />
          </label>
        </form>
      </Drawer>
    </section>
  );
}

function emptyForm(accountId = "", transactionType: TransactionType = "buy", instrumentId = ""): TransactionFormState {
  return {
    accountId,
    instrumentId,
    transactionType,
    tradeDate: getAppBusinessDate(),
    settlementDate: getAppBusinessDate(),
    quantity: "",
    price: "",
    grossAmount: "",
    fee: "",
    tax: "",
    adjustmentDirection: "increase",
    notes: ""
  };
}

function getTransactionTypeOptions(isBankCashAccount: boolean, currentTransactionType: TransactionType): TransactionType[] {
  const baseOptions = isBankCashAccount ? bankCashTransactionTypes : editableTransactionTypes;
  if (currentTransactionType === "tax") {
    return baseOptions;
  }
  return baseOptions.includes(currentTransactionType) ? baseOptions : [currentTransactionType, ...baseOptions];
}

function getBankCashInstruments(account: InvestmentAccount, instruments: Instrument[]): Instrument[] {
  return eligibleCash(account,instruments);
}

function getBankCashInstrumentError(
  account: InvestmentAccount | undefined,
  matchingCashInstruments: Instrument[]
): InvestmentMessage | null {
  if (!account) {
    return {kind:"transaction", key:"chooseBank"};
  }

  if (matchingCashInstruments.length === 0) {
    return {kind:"transaction", key:"missingCash", currency:account.baseCurrency};
  }

  if (matchingCashInstruments.length > 1) {
    return {kind:"transaction", key:"duplicateCash", currency:account.baseCurrency};
  }

  return null;
}

function findCashBalance(
  holdingsSummary: TransactionBalancesResponse | null,
  accountId: string,
  instrumentId: string
): TransactionBalancesResponse["cashBalances"][number] | null {
  return (
    holdingsSummary?.cashBalances?.find((holding) => holding.accountId === accountId && holding.instrumentId === instrumentId) ?? null
  );
}

interface TradeAvailabilityInput {
  form: TransactionFormState;
  holdingsSummary: TransactionBalancesResponse | null;
  selectedAccount: InvestmentAccount | undefined;
  selectedInstrument: Instrument | undefined;
  accountCashInstrument: Instrument | null;
  editingTransaction: InvestmentTransaction | undefined;
}

function getTradeAvailability(input: TradeAvailabilityInput, language: UiLanguage = "zh-CN"): { label: string | null; error: InvestmentMessage | null } {
  const t = i18n.getFixedT(language, "transactions");
  const { form, holdingsSummary, selectedAccount, selectedInstrument, accountCashInstrument, editingTransaction } = input;

  if (!selectedAccount) {
    return { label: null, error: null };
  }

  if (!holdingsSummary) return { label: null, error: null };
  const cashBalance = accountCashInstrument ? findCashBalance(holdingsSummary, selectedAccount.id, accountCashInstrument.id) : null;
  if (!cashBalance) {
    return { label: null, error: {kind:"transaction", key:"invalidCash"} as const };
  }

  if (form.transactionType === "buy") {
    const currentCashQuantity = cashBalance.quantity;
    const cashQuantity = addBackEditedBuyCash(currentCashQuantity, selectedAccount, editingTransaction);
    const label = t("availableCash", {currency:selectedAccount.baseCurrency, amount:formatDisplayAmount(cashQuantity, getDisplayLocale(language))});
    const requiredAmount =
      selectedInstrument?.currency === selectedAccount.baseCurrency ? calculateComparableBuyAmount(form) : null;
    const error =
      requiredAmount && compareDecimalStrings(requiredAmount, cashQuantity, 6) > 0
        ? {kind:"transaction", key:"insufficientCash"} as const
        : null;

    return { label, error };
  }

  if (form.transactionType === "sell" && selectedInstrument) {
    const currentQuantity =
      holdingsSummary?.holdings.find(
        (holding) => holding.accountId === selectedAccount.id && holding.instrumentId === selectedInstrument.id
      )?.quantity ?? "0";
    const availableQuantity = addBackEditedSellQuantity(currentQuantity, selectedAccount, selectedInstrument, editingTransaction);
    const label = t("availablePosition", {quantity:formatDisplayQuantity(availableQuantity, language)});
    const error =
      form.quantity.trim() && compareDecimalStrings(form.quantity, availableQuantity, 10) > 0
        ? {kind:"transaction", key:"insufficientPosition"} as const
        : null;

    return { label, error };
  }

  return { label: null, error: null };
}

function addBackEditedBuyCash(
  currentCashQuantity: string,
  selectedAccount: InvestmentAccount,
  editingTransaction: InvestmentTransaction | undefined
): string {
  if (
    editingTransaction?.transactionType !== "buy" ||
    editingTransaction.accountId !== selectedAccount.id ||
    editingTransaction.settlementCurrency !== selectedAccount.baseCurrency ||
    !editingTransaction.settlementAmount
  ) {
    return currentCashQuantity;
  }

  return addDecimalStrings(currentCashQuantity, editingTransaction.settlementAmount, 6);
}

function addBackEditedSellQuantity(
  currentQuantity: string,
  selectedAccount: InvestmentAccount,
  selectedInstrument: Instrument,
  editingTransaction: InvestmentTransaction | undefined
): string {
  if (
    editingTransaction?.transactionType !== "sell" ||
    editingTransaction.accountId !== selectedAccount.id ||
    editingTransaction.instrumentId !== selectedInstrument.id ||
    !editingTransaction.quantity
  ) {
    return currentQuantity;
  }

  return addDecimalStrings(currentQuantity, editingTransaction.quantity, 10);
}

function calculateComparableBuyAmount(form: TransactionFormState): string | null {
  const grossAmount = multiplyDecimalStrings(form.quantity, form.price, 6);

  if (!grossAmount) {
    return null;
  }

  const fee = normalizeDecimalString(form.fee || "0");
  const tax = normalizeDecimalString(form.tax || "0");

  if (!fee || !tax) {
    return null;
  }

  const total = toScaledBigInt(grossAmount, 6) + toScaledBigInt(fee, 6) + toScaledBigInt(tax, 6);
  return fromScaledBigInt(total, 6);
}

function formatDisplayQuantity(value: string | number | null | undefined, language: UiLanguage = "zh-CN"): string {
  const normalized = String(value ?? "").trim();
  const numericValue = Number(normalized);

  if (!normalized || !Number.isFinite(numericValue)) {
    return normalized || "--";
  }

  return numericValue.toLocaleString(getDisplayLocale(language), { maximumFractionDigits: 6 });
}

interface RenderTransactionRowInput {
  transaction: InvestmentTransaction;
  accountNames: Map<string, string>;
  instrumentNames: Map<string, string>;
  isAdmin: boolean;
  saving: boolean;
  editingTransactionId: string | null;
  linkedCashLeg: InvestmentTransaction | undefined;
  isExpanded: boolean;
  onToggleLinkedCashLeg: (transactionId: string) => void;
  onDetail: (transaction: InvestmentTransaction) => void;
  onDelete: (transaction: InvestmentTransaction) => void | Promise<void>;
  isChildRow?: boolean;
}

function renderTransactionRow(input: RenderTransactionRowInput, language: UiLanguage = "zh-CN") {
  const t = i18n.getFixedT(language, "transactions");
  const {
    transaction,
    accountNames,
    instrumentNames,
    isAdmin,
    saving,
    editingTransactionId,
    linkedCashLeg,
    isExpanded,
    onToggleLinkedCashLeg,
    onDetail,
    onDelete,
    isChildRow = false
  } = input;
  const canExpand = Boolean(linkedCashLeg);

  return (
    <tr
      className={[
        editingTransactionId === transaction.id ? "editing-row" : "",
        isChildRow ? "transaction-child-row" : "",
        !isChildRow ? "clickable-detail-row" : ""
      ]
        .filter(Boolean)
        .join(" ")}
      key={isChildRow ? `cash-${transaction.id}` : transaction.id}
      role={isChildRow ? undefined : "button"}
      tabIndex={isChildRow ? undefined : 0}
      aria-label={isChildRow ? undefined : t("viewRecord", {date:formatCalendarDate(transaction.tradeDate,"-",language)})}
      onClick={isChildRow ? undefined : (event) => handleTransactionRowClick(event, transaction, onDetail)}
      onKeyDown={isChildRow ? undefined : (event) => handleTransactionRowKeyDown(event, transaction, onDetail)}
    >
      <td className="transaction-expand-column">
        {canExpand ? (
          <button
            aria-label={isExpanded ? t("collapseCash") : t("expandCash")}
            className="transaction-expand-button"
            title={isExpanded ? t("collapseCash") : t("expandCash")}
            type="button"
            onClick={() => onToggleLinkedCashLeg(transaction.id)}
          >
            {isExpanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
          </button>
        ) : null}
      </td>
      <td>{formatCalendarDate(transaction.tradeDate,"-",language)}</td>
      <td>{transaction.movement ? [transaction.movement.sourceAccountId,transaction.movement.destinationAccountId].map(id=>accountNames.get(id)).join(" → ") : accountNames.get(transaction.accountId) ?? "-"}</td>
      <td>
        <span className="transaction-type-cell">
          <span className={transactionTypeClassName(transaction)}>{transaction.movementKind?t(transaction.movementKind):formatTransactionType(transaction, language)}</span>
        </span>
      </td>
      <td className="numeric-cell">{transaction.movement ? <>{transaction.movement.amount} {transaction.movement.sourceCurrency} → {transaction.movement.receipt} {transaction.movement.destinationCurrency}<br/>{t("fee")} {transaction.movement.fee} {transaction.movement.sourceCurrency}</> : <>{transaction.movementKind && (transaction.transactionType==="withdrawal"?"−":"+")}{displayAmount(transaction, language)} {transaction.currency}
        {transaction.movementKind && !/^0(?:\.0+)?$/.test(transaction.fee) && <small> · {t("fee")} {transaction.fee} {transaction.currency}</small>}</>}</td>
      <td>
        <span title={instrumentNames.get(transaction.instrumentId) ?? ""} className={`transaction-truncated ${isChildRow ? "transaction-child-indent" : ""}`}>
          {instrumentNames.get(transaction.instrumentId) ?? "-"}
        </span>
      </td>
      <td className="numeric-cell">{transaction.quantity ?? "-"}</td>
      <td className="numeric-cell">{transaction.transactionType === "buy" || transaction.transactionType === "sell" ? transaction.price ?? "—" : "—"}</td>
      <td>{transaction.settlementDate ?? "—"}</td>
      <td>{formatSettlement(transaction, language)}</td>
      <td><span className="transaction-truncated" title={transaction.notes ?? ""}>{transaction.notes ?? "-"}</span></td>
      <td>
        <div className="table-actions">
          <button
            aria-label={t(isAdmin && transaction.transactionSource !== "generated_cash_leg" ? "editRecord" : "viewRecord", {date:formatCalendarDate(transaction.tradeDate,"-",language)})}
            className="icon-button"
            title={isAdmin && transaction.transactionSource !== "generated_cash_leg" ? t("viewEdit") : t("view")}
            type="button"
            onClick={() => onDetail(transaction)}
            disabled={saving}
          >
            <Eye size={16} aria-hidden="true" />
          </button>
          {isAdmin && transaction.transactionSource === "manual" ? (
            <button
              aria-label={t("deleteRecord", {date:formatCalendarDate(transaction.tradeDate,"-",language)})}
              className="icon-button danger-icon-button"
              title={t("delete")}
              type="button"
              onClick={() => observeAsync(onDelete(transaction))}
              disabled={saving}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

function handleTransactionRowClick(
  event: MouseEvent<HTMLTableRowElement>,
  transaction: InvestmentTransaction,
  onDetail: (transaction: InvestmentTransaction) => void
) {
  if (!isInteractiveRowTarget(event.target, event.currentTarget)) {
    onDetail(transaction);
  }
}

function handleTransactionRowKeyDown(
  event: KeyboardEvent<HTMLTableRowElement>,
  transaction: InvestmentTransaction,
  onDetail: (transaction: InvestmentTransaction) => void
) {
  if (!isRowActivationKey(event.key) || isInteractiveRowTarget(event.target, event.currentTarget)) {
    return;
  }

  event.preventDefault();
  onDetail(transaction);
}

function isCompatibleInstrument(transactionType: TransactionType, instrument: Instrument): boolean {
  const cashType = ["opening_balance", "fee", "tax", "deposit", "withdrawal", "interest", "adjustment"].includes(transactionType);
  if (transactionType === "opening_position") {
    return instrument.assetType !== "cash";
  }
  return cashType ? instrument.assetType === "cash" : instrument.assetType !== "cash";
}

function toTransactionInput(form: TransactionFormState, instrument: Instrument): CreateInvestmentTransactionInput {
  const isOpeningTransaction = form.transactionType === "opening_position" || form.transactionType === "opening_balance";
  const base: CreateInvestmentTransactionInput = {
    accountId: form.accountId,
    instrumentId: form.instrumentId,
    transactionType: form.transactionType,
    tradeDate: form.tradeDate,
    settlementDate: isOpeningTransaction ? null : form.settlementDate || null,
    currency: instrument.currency,
    notes: form.notes || null
  };

  switch (form.transactionType) {
    case "opening_position":
      return {
        ...base,
        quantity: decimalString(form.quantity),
        price: null,
        grossAmount: decimalString(form.grossAmount),
        fee: "0",
        tax: "0",
        adjustmentDirection: null
      };
    case "opening_balance":
      return {
        ...base,
        quantity: null,
        price: null,
        grossAmount: decimalString(form.grossAmount),
        fee: "0",
        tax: "0",
        adjustmentDirection: null
      };
    case "buy":
    case "sell":
      return {
        ...base,
        quantity: decimalString(form.quantity),
        price: decimalString(form.price),
        fee: decimalString(form.fee, "0"),
        tax: decimalString(form.tax, "0"),
        adjustmentDirection: null
      };
    case "dividend":
      return {
        ...base,
        quantity: null,
        price: null,
        grossAmount: decimalString(form.grossAmount),
        fee: "0",
        tax: decimalString(form.tax, "0"),
        adjustmentDirection: null
      };
    case "deposit":
    case "withdrawal":
    case "interest":
      return {
        ...base,
        quantity: null,
        price: null,
        grossAmount: decimalString(form.grossAmount),
        fee: "0",
        tax: "0",
        adjustmentDirection: null
      };
    case "fee":
      return {
        ...base,
        quantity: null,
        price: null,
        grossAmount: null,
        fee: decimalString(form.fee),
        tax: "0",
        adjustmentDirection: null
      };
    case "tax":
      return {
        ...base,
        quantity: null,
        price: null,
        grossAmount: null,
        fee: "0",
        tax: decimalString(form.tax),
        adjustmentDirection: null
      };
    case "adjustment":
      return {
        ...base,
        quantity: null,
        price: null,
        grossAmount: decimalString(form.grossAmount),
        fee: "0",
        tax: "0",
        adjustmentDirection: form.adjustmentDirection
      };
  }
}

function formatInstrument(instrument: Instrument): string {
  return instrument.symbol ? `${instrument.symbol} - ${instrument.shortName}` : instrument.shortName;
}

function toFormDecimal(value: string | number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

function decimalString(value: string | number | null | undefined, fallback = ""): string {
  const normalized = toFormDecimal(value).trim();
  return normalized || fallback;
}

function formatTransactionType(transaction: InvestmentTransaction, language: UiLanguage = "zh-CN"): string {
  const t = i18n.getFixedT(language, "transactions");
  if (transaction.transactionSource === "generated_cash_leg") {
    return t("cashSettlement");
  }

  const label = getInvestmentLabel("transactionType", transaction.transactionType, language);
  const directionSuffix = transaction.adjustmentDirection
    ? `（${getInvestmentLabel("adjustmentDirection", transaction.adjustmentDirection, language)}）`
    : "";
  return `${label}${directionSuffix}`;
}

function transactionTypeClassName(transaction: InvestmentTransaction): string {
  if (transaction.transactionSource === "generated_cash_leg") {
    return "transaction-type transaction-type-generated";
  }

  if (transaction.transactionType === "buy" || transaction.transactionType === "deposit") {
    return "transaction-type transaction-type-red";
  }

  if (transaction.transactionType === "sell" || transaction.transactionType === "withdrawal") {
    return "transaction-type transaction-type-green";
  }

  return "transaction-type";
}

function displayAmount(transaction: InvestmentTransaction, language: UiLanguage = "zh-CN"): string {
  if (transaction.transactionSource === "generated_cash_leg") {
    return formatSignedCashSettlement(transaction, language);
  }

  if (transaction.transactionType === "fee") {
    return formatDisplayAmount(transaction.fee, getDisplayLocale(language));
  }
  if (transaction.transactionType === "tax") {
    return formatDisplayAmount(transaction.tax, getDisplayLocale(language));
  }
  return transaction.grossAmount === null ? "-" : formatDisplayAmount(transaction.grossAmount, getDisplayLocale(language));
}

function formatSettlement(transaction: InvestmentTransaction, language: UiLanguage = "zh-CN"): string {
  if (transaction.transactionSource === "generated_cash_leg") {
    return formatSignedCashSettlement(transaction, language);
  }

  if ((transaction.transactionType === "buy" || transaction.transactionType === "sell") && transaction.settlementAmount) {
    return `${transaction.settlementCurrency ?? transaction.currency} ${formatDisplayAmount(transaction.settlementAmount, getDisplayLocale(language))}`;
  }

  return "-";
}

function formatSignedCashSettlement(transaction: InvestmentTransaction, language: UiLanguage = "zh-CN"): string {
  if (!transaction.grossAmount) {
    return "-";
  }

  const prefix = transaction.transactionType === "deposit" ? "+" : transaction.transactionType === "withdrawal" ? "-" : "";
  return `${prefix}${formatDisplayAmount(transaction.grossAmount, getDisplayLocale(language))}`;
}

function isValuationImpactingFormChange(
  transaction: InvestmentTransaction,
  payload: CreateInvestmentTransactionInput
): boolean {
  return (
    transaction.accountId !== payload.accountId ||
    transaction.instrumentId !== payload.instrumentId ||
    transaction.transactionType !== payload.transactionType ||
    transaction.tradeDate !== payload.tradeDate ||
    (transaction.quantity ?? null) !== (payload.quantity ?? null) ||
    (transaction.price ?? null) !== (payload.price ?? null) ||
    (transaction.grossAmount ?? null) !== (payload.grossAmount ?? null) ||
    transaction.fee !== (payload.fee ?? "0") ||
    transaction.tax !== (payload.tax ?? "0") ||
    transaction.currency !== payload.currency ||
    (transaction.adjustmentDirection ?? null) !== (payload.adjustmentDirection ?? null)
  );
}

function toQuery(input: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

type TransactionError = UiErrorDescriptor | InvestmentMessage;
function toTransactionError(error: unknown, context: UiErrorContext): TransactionError {
 if (error instanceof TransactionBalanceError) return {kind:"transaction", key:"invalidCash"};
 return error instanceof InvestmentMessageError ? error.notice : describeUiError(error, context);
}
function renderTransactionError(error: TransactionError, language: UiLanguage): string {
 return "kind" in error ? translateInvestmentMessage(error, language) : translateUiError(error, language);
}

import {cashMovement} from "../services/cashMovementService";
import { investmentGroupRoute } from "./investmentGroupRoutes";
import { parseApiErrorDetails } from "@family-ledger/shared";
import { authRoute } from "./authRoutes";
import { withAccountAccessRequest, requestAccountPolicy, isSelectedAccountRequest } from "../auth/accountAccessContext";
import { readManagedAccountAccess, saveManagedAccountAccess } from "../services/accountAccessService";
import { AuthFailure } from "../auth/authErrors";
import { invalidateHistoryCache } from "../services/historyCache";
import { getAccountTotals } from "../services/accountService";
import { logCaughtError, logError, withRequestLogging } from "../utils/errorLogging";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { apiErrorRoute } from "./apiErrorRoutes";
import {
  createInvestmentAccount,
  deleteInvestmentAccount,
  getAccounts,
  updateInvestmentAccount
} from "../services/accountService";
import { getAccountDetail } from "../services/accountDetailService";
import {
  getTradingPasswordGateStatus,
  revealTradingPassword,
  updateTradingPassword,
  updateTradingPasswordGate
} from "../services/accountTradingPasswordService";
import { getSnapshotCoverage } from "../services/snapshotCoverageService";
import { getDashboard } from "../services/dashboardService";
import { getAccountPurposeOverview, getHoldingDetail, getHoldings } from "../services/holdingService";
import { getTransactionBalances } from "../services/transactionService";
import {
  getDataMaintenanceBackupRuns,
  getDataMaintenanceFxRates,
  getDataMaintenanceInstrumentPrices,
  getDataMaintenanceJobRuns,
  getDataMaintenanceProviderRuns,
  triggerDataMaintenanceRetrieval
} from "../services/dataMaintenanceService";
import {
  createKernelPriceAnchor,
  maintainMarket, readMarketHistory,
  getKernelPriceAnchors,
  getMarketDataSources
} from "../services/marketDataSourceService";
import { getManagedUsers, updateManagedUser } from "../services/managedUserService";
import { getMonthlySummary } from "../services/monthlySummaryService";
import { getMonthlyReview, updateMonthlyReview } from "../services/monthlyReviewService";
import {
  createInvestmentInstrument,
  deleteInvestmentInstrument,
  getInstruments,
  updateInvestmentInstrument
} from "../services/instrumentService";
import {
  createInvestmentTransaction,
  deleteInvestmentTransaction,
  getTransactions,
  updateInvestmentTransaction
} from "../services/transactionService";
import { getPortfolioSnapshotsResponse } from "../services/portfolioSnapshotService";
import { getProfilePreferences, updateProfilePreferences } from "../services/profileService";
import { ApiAuthError, requireRole } from "../auth/auth";
import { spendingRoute } from "./spendingRoutes";
import { educationReserveRoute } from "./educationReserveRoutes";
import { getCashflowReport } from "../services/educationReserveService";
import { ApiRequestError } from "../utils/apiError";
import { parseJsonBody } from "../utils/requestBody";
import { failure, preflight, success } from "../utils/response";

type RouteHandler = (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;
type DynamicRouteHandler = (
  event: APIGatewayProxyEventV2,
  params: Record<string, string>
) => Promise<APIGatewayProxyStructuredResultV2>;

const routes: Record<string, RouteHandler> = {
  "GET /health": async () => success({ status: "ok" }),
  "GET /me": async (event) => { const user = await requireRole(event, "viewer"); return success({ user, accountAccess: requestAccountPolicy() }); },
  "GET /settings/preferences": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({ user, preferences: await getProfilePreferences(user) });
  },
  "GET /settings/trading-password-gate": async (event) => {
    await requireRole(event, "admin");
    return success(await getTradingPasswordGateStatus());
  },
  "GET /users": async (event) => {
    const user = await requireRole(event, "admin");
    return success({ user, users: await getManagedUsers() });
  },
  "PATCH /settings/preferences": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({ user, preferences: await updateProfilePreferences(parseJsonBody(event), user) });
  },
  "PATCH /settings/trading-password-gate": async (event) => {
    await requireRole(event, "admin");
    return success(await updateTradingPasswordGate(parseJsonBody(event)));
  },
  "GET /accounts": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({ user, accounts: await getAccounts() });
  },
  "GET /accounts/totals": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({ totals: await getAccountTotals({ currency: event.queryStringParameters?.currency, user }) });
  },
  "POST /accounts": async (event) => {
    const user = await requireRole(event, "admin");
    const account = await createInvestmentAccount(parseJsonBody(event), user);
    return success({ account }, 201);
  },
  "GET /instruments": async (event) => {
    const user = await requireRole(event, "viewer");
    const instruments = await getInstruments();
    return success({ user, instruments: isSelectedAccountRequest() ? instruments.map(item => ({ ...item, notes: null, description: null, sourceUrl: null, createdByUserId: null, updatedByUserId: null })) : instruments });
  },
  "POST /instruments": async (event) => {
    const user = await requireRole(event, "admin");
    const instrument = await createInvestmentInstrument(parseJsonBody(event), user);
    return success({ instrument }, 201);
  },
  "GET /transactions": async (event) => {
    const user = await requireRole(event, "viewer");
    const result = await getTransactions(event.queryStringParameters ?? {});
    return success({ user, transactions: result.items, pagination: result.pagination, ...(result.linkedCashLegs ? { linkedCashLegs: result.linkedCashLegs } : {}) });
  },
  "GET /transactions/balances": async (event) => {
    await requireRole(event, "viewer");
    return success(await getTransactionBalances());
  },
  "POST /cash-movements/preview": async event => {
    const user = await requireRole(event, "admin");
    const key = Object.entries(event.headers ?? {}).find(([name]) => name.toLowerCase() === "idempotency-key")?.[1];
    return success(await cashMovement(key ? "lookup" : "preview", user.id, parseJsonBody(event), undefined, key));
  },
  "POST /cash-movements": async event => {
    const user = await requireRole(event, "admin");
    const key = Object.entries(event.headers ?? {}).find(([name]) => name.toLowerCase() === "idempotency-key")?.[1];
    return success(await cashMovement("create", user.id, parseJsonBody(event), undefined, key), 201);
  },
  "POST /transactions": async (event) => {
    const user = await requireRole(event, "admin");
    const key = Object.entries(event.headers ?? {}).find(([name]) => name.toLowerCase() === "idempotency-key")?.[1];
    const transaction = await createInvestmentTransaction(parseJsonBody(event), user, key);
    return success({ transaction }, 201);
  },
  "GET /holdings": async (event) => {
    const user = await requireRole(event, "viewer");
    const holdings = await getHoldings({ currency: event.queryStringParameters?.currency, quoteMode: event.queryStringParameters?.quoteMode, user });
    return success({ user, ...holdings });
  },
  "GET /account-purpose-overview": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({ user, overview: await getAccountPurposeOverview({
      purpose: event.queryStringParameters?.purpose,
      currency: event.queryStringParameters?.currency,
      from: event.queryStringParameters?.from,
      to: event.queryStringParameters?.to,
      accountId: event.queryStringParameters?.accountId,
      user
    }) });
  },
  "GET /holdings/detail": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({
      user,
      holdingDetail: await getHoldingDetail({
        accountId: event.queryStringParameters?.accountId,
        instrumentId: event.queryStringParameters?.instrumentId,
        currency: event.queryStringParameters?.currency,
        user
      })
    });
  },
  "GET /dashboard": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({ user, dashboard: await getDashboard({ currency: event.queryStringParameters?.currency, quoteMode: event.queryStringParameters?.quoteMode, user }) });
  },
  "GET /portfolio-snapshots": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({
      user,
      ...await getPortfolioSnapshotsResponse({
        purpose: event.queryStringParameters?.includeCurrencyTrend === "true" ? event.queryStringParameters.purpose : event.queryStringParameters?.purpose ?? "investment",
        includeCurrencyTrend: event.queryStringParameters?.includeCurrencyTrend,
        from: event.queryStringParameters?.from,
        to: event.queryStringParameters?.to,
        currency: event.queryStringParameters?.currency,
        limit: event.queryStringParameters?.limit,
        order: event.queryStringParameters?.order,
        includeTrend: event.queryStringParameters?.includeTrend,
      bypassCache: event.queryStringParameters?.bypassCache,
        offset: event.queryStringParameters?.offset,
        includeComparison: event.queryStringParameters?.includeComparison,
        trendRange: event.queryStringParameters?.trendRange,
        user
      })
    });
  },
  "GET /reports/monthly-summary": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({
      user,
      monthlySummary: await getMonthlySummary({
        month: event.queryStringParameters?.month,
        currency: event.queryStringParameters?.currency,
        user
      })
    });
  },
  "GET /reports/monthly-review": async (event) => {
    const user = await requireRole(event, "viewer");
    return success({
      user,
      monthlyReview: await getMonthlyReview(event.queryStringParameters?.month)
    });
  },
  "PATCH /reports/monthly-review": async (event) => {
    const user = await requireRole(event, "admin");
    return success({
      user,
      monthlyReview: await updateMonthlyReview(event.queryStringParameters?.month, parseJsonBody(event), user)
    });
  },
  "GET /data-maintenance/fx-rates": async (event) => {
    const user = await requireRole(event, "viewer");
    const result = await getDataMaintenanceFxRates(event.queryStringParameters ?? {});
    return success({ user, fxRates: result.items, pagination: result.pagination });
  },
  "GET /data-maintenance/market-sessions": async (event) => {
    await requireRole(event,"viewer");
    return success({markets:await readMarketHistory(event.queryStringParameters?.date)});
  },
  "POST /data-maintenance/market-sessions": async (event) => {
    const user = await requireRole(event,"admin");
    const result = await maintainMarket(parseJsonBody(event),user,event.requestContext.requestId);
    return success(result,result.queued ? 202 : 200);
  },
  "GET /data-maintenance/data-sources": async (event) => {
    const user = await requireRole(event, "viewer");
    if (isSelectedAccountRequest()) throw new ApiRequestError("FORBIDDEN", "此维护信息仅全部账户用户可访问。", 403);
    const [dataSources, snapshotCoverage] = await Promise.all([
      getMarketDataSources(), getSnapshotCoverage().catch(() => null)
    ]);
    return success({ user, dataSources, snapshotCoverage });
  },
  "GET /data-maintenance/data-sources/kernel-estimate/anchors": async (event) => {
    const user = await requireRole(event, "viewer");
    if (isSelectedAccountRequest()) throw new ApiRequestError("FORBIDDEN", "此维护信息仅全部账户用户可访问。", 403);
    return success({ user, anchors: await getKernelPriceAnchors() });
  },
  "POST /data-maintenance/data-sources/kernel-estimate/anchors": async (event) => {
    const user = await requireRole(event, "admin");
    const anchor = await createKernelPriceAnchor(parseJsonBody(event), user);
    return success({ user, anchor }, 201);
  },
  "GET /data-maintenance/instrument-prices": async (event) => {
    const user = await requireRole(event, "viewer");
    if (isSelectedAccountRequest()) throw new ApiRequestError("FORBIDDEN", "此维护信息仅全部账户用户可访问。", 403);
    const result = await getDataMaintenanceInstrumentPrices(event.queryStringParameters ?? {});
    return success({ user, prices: result.items, pagination: result.pagination });
  },
  "GET /data-maintenance/job-runs": async (event) => {
    const user = await requireRole(event, "viewer");
    if (isSelectedAccountRequest()) throw new ApiRequestError("FORBIDDEN", "此维护信息仅全部账户用户可访问。", 403);
    const result = await getDataMaintenanceJobRuns(event.queryStringParameters ?? {});
    return success({ user, jobRuns: result.items, pagination: result.pagination });
  },
  "GET /data-maintenance/backups": async (event) => {
    const user = await requireRole(event, "viewer");
    if (isSelectedAccountRequest()) throw new ApiRequestError("FORBIDDEN", "此维护信息仅全部账户用户可访问。", 403);
    const result = await getDataMaintenanceBackupRuns(event.queryStringParameters ?? {});
    return success({ user, backupRuns: result.items, backupSummary: result.summary, pagination: result.pagination });
  },
  "POST /data-maintenance/retrievals": async (event) => {
    const user = await requireRole(event, "admin");
    const requestId = event.requestContext.requestId;
    const retrieval = await triggerDataMaintenanceRetrieval(parseJsonBody(event), user, requestId);
    return success({ user, retrieval }, 202);
  }
};

const dynamicRoutes: Array<{
  method: string;
  pattern: RegExp;
  handler: DynamicRouteHandler;
}> = [
  {
    method: "GET",
    pattern: /^\/settings\/users\/(?<id>[^/]+)\/account-access$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "admin");
      return success({ accountAccess: await readManagedAccountAccess(params.id, user) });
    }
  },
  {
    method: "PUT",
    pattern: /^\/settings\/users\/(?<id>[^/]+)\/account-access$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "admin");
      return success({ accountAccess: await saveManagedAccountAccess(params.id, parseJsonBody(event), user) });
    }
  },
  {
    method: "GET",
    pattern: /^\/accounts\/(?<id>[^/]+)\/detail$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "viewer");
      return success({
        user,
        accountDetail: await getAccountDetail({
          accountId: params.id,
          currency: event.queryStringParameters?.currency,
          trendRange: event.queryStringParameters?.trendRange,
          recentLimit: event.queryStringParameters?.recentLimit,
          quoteMode: event.queryStringParameters?.quoteMode,
          user
        })
      });
    }
  },
  {
    method: "POST",
    pattern: /^\/accounts\/(?<id>[^/]+)\/trading-password\/reveal$/,
    handler: async (event, params) => {
      await requireRole(event, "viewer");
      return success(await revealTradingPassword(params.id, parseJsonBody(event)));
    }
  },
  {
    method: "PUT",
    pattern: /^\/accounts\/(?<id>[^/]+)\/trading-password$/,
    handler: async (event, params) => {
      await requireRole(event, "admin");
      return success(await updateTradingPassword(params.id, parseJsonBody(event)));
    }
  },
  {
    method: "PUT",
    pattern: /^\/accounts\/(?<id>[^/]+)$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "admin");
      const account = await updateInvestmentAccount(params.id, parseJsonBody(event), user);
      return success({ account });
    }
  },
  {
    method: "PATCH",
    pattern: /^\/users\/(?<id>[^/]+)$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "admin");
      return success({ managedUser: await updateManagedUser(params.id, parseJsonBody(event), user) });
    }
  },
  {
    method: "DELETE",
    pattern: /^\/accounts\/(?<id>[^/]+)$/,
    handler: async (_event, params) => {
      await requireRole(_event, "admin");
      await deleteInvestmentAccount(params.id);
      return success({ deleted: true });
    }
  },
  {
    method: "PUT",
    pattern: /^\/instruments\/(?<id>[^/]+)$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "admin");
      const instrument = await updateInvestmentInstrument(params.id, parseJsonBody(event), user);
      return success({ instrument });
    }
  },
  {
    method: "DELETE",
    pattern: /^\/instruments\/(?<id>[^/]+)$/,
    handler: async (event, params) => {
      await requireRole(event, "admin");
      await deleteInvestmentInstrument(params.id);
      return success({ deleted: true });
    }
  },
  {
    method:"PUT",
    pattern:/^\/cash-movements\/(?<id>[^/]+)$/,
    handler:async(event,params)=>{
      const user=await requireRole(event,"admin");
      return success(await cashMovement("update",user.id,parseJsonBody(event),params.id));
    }
  },{
    method:"DELETE",
    pattern:/^\/cash-movements\/(?<id>[^/]+)$/,
    handler:async(event,params)=>{
      const user=await requireRole(event,"admin");
      return success(await cashMovement("delete",user.id,{expectedVersion:Number(event.queryStringParameters?.expectedVersion)},params.id));
    }
  },{
    method: "PUT",
    pattern: /^\/transactions\/(?<id>[^/]+)$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "admin");
      const transaction = await updateInvestmentTransaction(params.id, parseJsonBody(event), user);
      return success({ transaction });
    }
  },
  {
    method: "DELETE",
    pattern: /^\/transactions\/(?<id>[^/]+)$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "admin");
      await deleteInvestmentTransaction(params.id, user);
      return success({ deleted: true });
    }
  },
  {
    method: "GET",
    pattern: /^\/data-maintenance\/job-runs\/(?<id>[^/]+)\/provider-runs$/,
    handler: async (event, params) => {
      const user = await requireRole(event, "viewer");
      if (isSelectedAccountRequest()) throw new ApiRequestError("FORBIDDEN", "此维护信息仅全部账户用户可访问。", 403);
    return success({ user, providerRuns: await getDataMaintenanceProviderRuns(params.id) });
    }
  }
];

export async function route(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return withAccountAccessRequest(() => withRequestLogging({ requestId: event.requestContext.requestId, method: event.requestContext.http.method, path: event.rawPath }, async () => {
    const response = await routeRequest(event);
    try {
      const policy = requestAccountPolicy();
      if (policy) response.headers = { ...response.headers, "x-account-scope": `${policy.userId}:${policy.revision}` };
    } catch { /* Public and rejected requests have no account policy. */ }
    return response;
  }));
}

async function routeRequest(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    if (event.requestContext.http.method === "OPTIONS") {
      return preflight();
    }

    if (event.rawPath.startsWith("/auth/") || /^\/settings\/users\/[^/]+\/reset-password$/.test(event.rawPath)) return await authRoute(event);
    if (event.rawPath === "/investment-groups" || event.rawPath.startsWith("/investment-groups/")) return await investmentGroupRoute(event);
    if (event.rawPath === "/data-maintenance/errors" || event.rawPath.startsWith("/data-maintenance/errors/")) return await apiErrorRoute(event);
    if (event.rawPath === "/education-reserve" || event.rawPath.startsWith("/education-reserve/")) return await educationReserveRoute(event);
    if (event.rawPath === "/cashflows" && event.requestContext.http.method === "GET") {
      const user = await requireRole(event, "viewer");
      return success({ user, ...await getCashflowReport(event.queryStringParameters ?? {}) });
    }
    if (event.rawPath.startsWith("/spending/")) return await spendingRoute(event);
    const handler = resolveRoute(event);

    if (!handler) {
      return failure({ code: "NOT_FOUND", message: "Route not found." }, 404);
    }

    const response = await handler();
    if (event.requestContext.http.method !== "GET" && (response.statusCode ?? 200) < 400) invalidateHistoryCache();
    return response;
  } catch (error) {
    if (error instanceof ApiAuthError || error instanceof ApiRequestError) logCaughtError("request.failed", error);
    else logError("request.failed", error, "ERROR");
    if (error instanceof ApiAuthError) {
      return failure(
        {
          code: error.statusCode === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
          message: error.message
        },
        error.statusCode
      );
    }

    if (error instanceof ApiRequestError) {
      const details = parseApiErrorDetails(error.details);
      const response = failure({ code: error.code, message: error.message, ...(details ? { details } : {}) }, error.statusCode);
      if(error instanceof AuthFailure && error.retryAfter) response.headers = {...response.headers, "retry-after":String(error.retryAfter)};
      return response;
    }

    return failure({ code: "INTERNAL_ERROR", message: "Unexpected server error." }, 500);
  }
}

function resolveRoute(event: APIGatewayProxyEventV2): (() => Promise<APIGatewayProxyStructuredResultV2>) | null {
  const method = event.requestContext.http.method;
  const routeKey = `${method} ${event.rawPath}`;
  const exactHandler = routes[routeKey];

  if (exactHandler) {
    return () => exactHandler(event);
  }

  for (const routeDefinition of dynamicRoutes) {
    if (routeDefinition.method !== method) {
      continue;
    }

    const match = routeDefinition.pattern.exec(event.rawPath);

    if (match?.groups) {
      return () => routeDefinition.handler(event, match.groups as Record<string, string>);
    }
  }

  return null;
}

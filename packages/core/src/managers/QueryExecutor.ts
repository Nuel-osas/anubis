import type { NetworkManager } from './NetworkManager.js';
import type { NetworkConfig } from '../types/network.js';
import { queryKeys } from '../types/query.js';

export interface QueryOptions {
  signal?: AbortSignal;
}

export interface PaginatedQueryOptions extends QueryOptions {
  cursor?: string | null;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  nextCursor: string | null;
  hasNextPage: boolean;
}

/**
 * Framework-agnostic query executor.
 * Calls IotaClient methods via the NetworkManager and provides
 * query key generation for cache integration.
 */
export class QueryExecutor<
  T extends Record<string, NetworkConfig> = Record<string, NetworkConfig>,
> {
  constructor(private networkManager: NetworkManager<T>) {}

  /**
   * Execute a query method on the current IotaClient.
   */
  async query<TResult = unknown>(
    method: string,
    params?: Record<string, unknown>,
    options?: QueryOptions,
  ): Promise<TResult> {
    const client = this.networkManager.getClient();
    const fn = client[method];
    if (typeof fn !== 'function') {
      throw new Error(`IotaClient has no method "${method}"`);
    }
    return fn.call(client, { ...params, signal: options?.signal });
  }

  /**
   * Execute a paginated query, returning a single page.
   */
  async paginatedQuery<TResult = unknown>(
    method: string,
    params?: Record<string, unknown>,
    options?: PaginatedQueryOptions,
  ): Promise<PaginatedResult<TResult>> {
    const result = await this.query<any>(method, {
      ...params,
      cursor: options?.cursor,
      limit: options?.limit,
    }, options);

    return {
      data: result.data ?? [],
      nextCursor: result.nextCursor ?? null,
      hasNextPage: result.hasNextPage ?? false,
    };
  }

  /**
   * Fetch ALL pages of a paginated query.
   */
  async fetchAllPages<TResult = unknown>(
    method: string,
    params?: Record<string, unknown>,
    options?: QueryOptions & { maxPages?: number },
  ): Promise<TResult[]> {
    const maxPages = options?.maxPages ?? 100;
    const allData: TResult[] = [];
    let cursor: string | null = null;
    let hasNextPage = true;
    let pageCount = 0;

    while (hasNextPage && pageCount < maxPages) {
      const page = await this.paginatedQuery<TResult>(
        method,
        { ...params, cursor },
        options,
      );
      allData.push(...page.data);
      cursor = page.nextCursor;
      hasNextPage = page.hasNextPage;
      pageCount++;
    }

    return allData;
  }

  /**
   * Generate a query key for cache management.
   * Compatible with TanStack Query, SWR, or any cache-key-based system.
   */
  getQueryKey(method: string, params?: unknown): readonly (string | unknown)[] {
    const network = this.networkManager.getCurrentNetwork();
    return queryKeys.method(network, method, params);
  }

  /**
   * Get query keys scoped to the current network (for cache invalidation).
   */
  getNetworkQueryKey(): readonly [string, string] {
    const network = this.networkManager.getCurrentNetwork();
    return queryKeys.all(network);
  }
}

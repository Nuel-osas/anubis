import { computed, type MaybeRefOrGetter, toValue } from 'vue';
import {
  useQuery,
  useSuspenseQuery,
  useInfiniteQuery,
  useMutation,
  type UseQueryOptions,
  type UseSuspenseQueryOptions,
  type UseInfiniteQueryOptions,
  type UseMutationOptions,
  type QueryKey,
} from '@tanstack/vue-query';
import { queryKeys } from '@iota-wallet-kit/core';
import { useNetworkManager } from './index.js';

type ClientMethod = string;

/**
 * Type-safe query hook for any IotaClient RPC method.
 *
 * Usage:
 *   const { data } = useIotaClientQuery('getBalance', { owner: address });
 *   const { data } = useIotaClientQuery('getObject', { id: objectId });
 */
export function useIotaClientQuery<TResult = unknown>(
  method: ClientMethod,
  params?: MaybeRefOrGetter<Record<string, unknown> | undefined>,
  options?: Omit<UseQueryOptions<TResult, Error, TResult, QueryKey>, 'queryKey' | 'queryFn'> & {
    enabled?: MaybeRefOrGetter<boolean>;
  },
) {
  const networkManager = useNetworkManager();

  const queryKey = computed(() => {
    const network = networkManager.getCurrentNetwork();
    const resolvedParams = toValue(params);
    return queryKeys.method(network, method, resolvedParams);
  });

  return useQuery<TResult, Error, TResult, QueryKey>({
    ...options,
    queryKey: queryKey as any,
    queryFn: async ({ signal }) => {
      const client = networkManager.getClient();
      const fn = client[method];
      if (typeof fn !== 'function') {
        throw new Error(`IotaClient has no method "${method}"`);
      }
      const resolvedParams = toValue(params);
      return fn.call(client, { ...resolvedParams, signal });
    },
  });
}

/**
 * Suspense-compatible query hook. Uses TanStack Query v5's useSuspenseQuery
 * which throws a promise for Vue Suspense boundaries.
 */
export function useIotaClientSuspenseQuery<TResult = unknown>(
  method: ClientMethod,
  params?: MaybeRefOrGetter<Record<string, unknown> | undefined>,
  options?: Omit<UseSuspenseQueryOptions<TResult, Error, TResult, QueryKey>, 'queryKey' | 'queryFn'>,
) {
  const networkManager = useNetworkManager();

  const queryKey = computed(() => {
    const network = networkManager.getCurrentNetwork();
    const resolvedParams = toValue(params);
    return queryKeys.method(network, method, resolvedParams);
  });

  return useSuspenseQuery<TResult, Error, TResult, QueryKey>({
    ...options,
    queryKey: queryKey as any,
    queryFn: async ({ signal }) => {
      const client = networkManager.getClient();
      const fn = client[method];
      if (typeof fn !== 'function') {
        throw new Error(`IotaClient has no method "${method}"`);
      }
      const resolvedParams = toValue(params);
      return fn.call(client, { ...resolvedParams, signal });
    },
  });
}

/**
 * Type-safe infinite/paginated query for methods that return cursor + hasNextPage.
 *
 * Usage:
 *   const { data, fetchNextPage, hasNextPage } = useIotaClientInfiniteQuery(
 *     'getOwnedObjects',
 *     { owner: address },
 *   );
 */
export function useIotaClientInfiniteQuery<TResult = unknown>(
  method: ClientMethod,
  params?: MaybeRefOrGetter<Record<string, unknown> | undefined>,
  options?: Omit<
    UseInfiniteQueryOptions<any, Error, any, any, QueryKey, string | null>,
    'queryKey' | 'queryFn' | 'getNextPageParam' | 'initialPageParam'
  >,
) {
  const networkManager = useNetworkManager();

  const queryKey = computed(() => {
    const network = networkManager.getCurrentNetwork();
    const resolvedParams = toValue(params);
    return queryKeys.method(network, method, resolvedParams);
  });

  return useInfiniteQuery({
    ...options,
    queryKey: queryKey as any,
    queryFn: async ({ pageParam, signal }) => {
      const client = networkManager.getClient();
      const fn = client[method];
      if (typeof fn !== 'function') {
        throw new Error(`IotaClient has no method "${method}"`);
      }
      const resolvedParams = toValue(params);
      return fn.call(client, {
        ...resolvedParams,
        cursor: pageParam ?? undefined,
        signal,
      });
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: any) =>
      lastPage?.hasNextPage ? (lastPage.nextCursor ?? null) : null,
  });
}

/**
 * Type-safe mutation hook for IotaClient methods (executeTransactionBlock, etc).
 *
 * Usage:
 *   const { mutateAsync } = useIotaClientMutation('executeTransactionBlock');
 *   await mutateAsync({ transactionBlock, signature });
 */
export function useIotaClientMutation<TResult = unknown, TParams = Record<string, unknown>>(
  method: ClientMethod,
  options?: Omit<UseMutationOptions<TResult, Error, TParams, unknown>, 'mutationFn'>,
) {
  const networkManager = useNetworkManager();

  return useMutation<TResult, Error, TParams, unknown>({
    ...options,
    mutationFn: async (params: TParams) => {
      const client = networkManager.getClient();
      const fn = client[method];
      if (typeof fn !== 'function') {
        throw new Error(`IotaClient has no method "${method}"`);
      }
      return fn.call(client, params);
    },
  });
}

/**
 * Returns queryOptions for use with queryClient.prefetchQuery or
 * queryClient.fetchQuery outside of components.
 */
export function getIotaClientQueryOptions<TResult = unknown>(
  networkManager: ReturnType<typeof useNetworkManager>,
  method: ClientMethod,
  params?: Record<string, unknown>,
) {
  const network = networkManager.getCurrentNetwork();
  return {
    queryKey: queryKeys.method(network, method, params),
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const client = networkManager.getClient();
      const fn = client[method];
      if (typeof fn !== 'function') {
        throw new Error(`IotaClient has no method "${method}"`);
      }
      return fn.call(client, { ...params, signal }) as Promise<TResult>;
    },
  };
}

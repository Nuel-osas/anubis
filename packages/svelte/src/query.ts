import { derived, get, readable, type Readable } from 'svelte/store';
import {
  createQuery,
  createInfiniteQuery,
  createMutation,
  type CreateQueryOptions,
  type CreateInfiniteQueryOptions,
  type CreateMutationOptions,
  type QueryKey,
} from '@tanstack/svelte-query';
import { queryKeys, type NetworkManager, type NetworkConfig } from '@iota-wallet-kit/core';

type ClientMethod = string;

/** Wraps a plain value as an immutable Readable store. */
function toReadable<T>(value: T): Readable<T> {
  return readable(value, () => {});
}

/**
 * Creates a type-safe Svelte query store for any IotaClient RPC method.
 *
 * Usage:
 *   const balance = createIotaClientQuery(networkKit, 'getBalance', { owner: address });
 *   $balance.data // reactive
 */
export function createIotaClientQuery<TResult = unknown>(
  networkKit: { currentNetwork: Readable<string>; getClient: (network?: string) => any },
  method: ClientMethod,
  params?: Record<string, unknown> | Readable<Record<string, unknown> | undefined>,
  options?: Omit<CreateQueryOptions<TResult, Error, TResult, QueryKey>, 'queryKey' | 'queryFn'>,
) {
  const resolvedParams: Readable<Record<string, unknown> | undefined> =
    params && 'subscribe' in params
      ? (params as Readable<Record<string, unknown> | undefined>)
      : toReadable(params);

  const queryKey = derived(
    [networkKit.currentNetwork, resolvedParams],
    ([$network, $params]) => queryKeys.method($network, method, $params),
  );

  return createQuery<TResult, Error, TResult, QueryKey>(
    derived(queryKey, ($key) => ({
      ...options,
      queryKey: $key as unknown as QueryKey,
      queryFn: async ({ signal }: { signal?: AbortSignal }) => {
        const client = networkKit.getClient();
        const fn = client[method];
        if (typeof fn !== 'function') {
          throw new Error(`IotaClient has no method "${method}"`);
        }
        const p = get(resolvedParams);
        return fn.call(client, { ...p, signal });
      },
    })),
  );
}

/**
 * Creates a paginated/infinite query store for methods returning cursor + hasNextPage.
 *
 * Usage:
 *   const objects = createIotaClientInfiniteQuery(networkKit, 'getOwnedObjects', { owner });
 *   $objects.data.pages // all fetched pages
 *   $objects.fetchNextPage()
 */
export function createIotaClientInfiniteQuery<TResult = unknown>(
  networkKit: { currentNetwork: Readable<string>; getClient: (network?: string) => any },
  method: ClientMethod,
  params?: Record<string, unknown> | Readable<Record<string, unknown> | undefined>,
  options?: Omit<
    CreateInfiniteQueryOptions<any, Error, any, any, QueryKey, string | null>,
    'queryKey' | 'queryFn' | 'getNextPageParam' | 'initialPageParam'
  >,
) {
  const resolvedParams: Readable<Record<string, unknown> | undefined> =
    params && 'subscribe' in params
      ? (params as Readable<Record<string, unknown> | undefined>)
      : toReadable(params);

  const queryKey = derived(
    [networkKit.currentNetwork, resolvedParams],
    ([$network, $params]) => queryKeys.method($network, method, $params),
  );

  return createInfiniteQuery(
    derived(queryKey, ($key) => ({
      ...options,
      queryKey: $key as unknown as QueryKey,
      queryFn: async ({ pageParam, signal }: { pageParam?: string | null; signal?: AbortSignal }) => {
        const client = networkKit.getClient();
        const fn = client[method];
        if (typeof fn !== 'function') {
          throw new Error(`IotaClient has no method "${method}"`);
        }
        const p = get(resolvedParams);
        return fn.call(client, {
          ...p,
          cursor: pageParam ?? undefined,
          signal,
        });
      },
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage: any) =>
        lastPage?.hasNextPage ? (lastPage.nextCursor ?? null) : null,
    })),
  );
}

/**
 * Creates a mutation store for IotaClient methods.
 *
 * Usage:
 *   const exec = createIotaClientMutation(networkKit, 'executeTransactionBlock');
 *   await $exec.mutateAsync({ transactionBlock, signature });
 */
export function createIotaClientMutation<TResult = unknown, TParams = Record<string, unknown>>(
  networkKit: { getClient: (network?: string) => any },
  method: ClientMethod,
  options?: Omit<CreateMutationOptions<TResult, Error, TParams, unknown>, 'mutationFn'>,
) {
  return createMutation<TResult, Error, TParams, unknown>({
    ...options,
    mutationFn: async (params: TParams) => {
      const client = networkKit.getClient();
      const fn = client[method];
      if (typeof fn !== 'function') {
        throw new Error(`IotaClient has no method "${method}"`);
      }
      return fn.call(client, params);
    },
  });
}

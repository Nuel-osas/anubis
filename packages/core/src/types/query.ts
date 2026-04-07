/**
 * Type-safe RPC method mapping for IotaClient.
 *
 * Rather than importing IotaClient types directly (which would make
 * @iota/iota-sdk a hard dependency), we define the method signatures
 * generically. The actual type safety comes from the IotaClient instance
 * passed to the NetworkManager — the query helpers infer types from it.
 */

/** Methods that return paginated results (cursor + hasNextPage) */
export type PaginatedRpcMethods =
  | 'getCoins'
  | 'getAllCoins'
  | 'getOwnedObjects'
  | 'queryTransactionBlocks'
  | 'queryEvents'
  | 'getDynamicFields'
  | 'getCheckpoints'
  | 'getEpochs'
  | 'getEpochMetrics'
  | 'iotaNamesFindAllRegistrationNFTs';

/** Methods that mutate state (execute transactions) */
export type MutationRpcMethods =
  | 'executeTransactionBlock'
  | 'signAndExecuteTransaction';

/** Query key factory for cache management */
export type QueryKeyFactory = {
  all: (network: string) => readonly [string, string];
  method: (
    network: string,
    method: string,
    params?: unknown,
  ) => readonly [string, string, string, unknown?];
};

export const queryKeys: QueryKeyFactory = {
  all: (network) => ['iota-rpc', network] as const,
  method: (network, method, params) =>
    params !== undefined
      ? (['iota-rpc', network, method, params] as const)
      : (['iota-rpc', network, method] as const),
};

/**
 * Extracts method names from an IotaClient-like object.
 * This allows type inference without importing the actual IotaClient type.
 */
export type ClientMethodNames<TClient> = {
  [K in keyof TClient]: TClient[K] extends (...args: any[]) => Promise<any>
    ? K
    : never;
}[keyof TClient] &
  string;

/** Extracts the parameter type of a client method */
export type ClientMethodParams<
  TClient,
  TMethod extends keyof TClient,
> = TClient[TMethod] extends (params: infer P, ...args: any[]) => any ? P : never;

/** Extracts the return type of a client method */
export type ClientMethodReturn<
  TClient,
  TMethod extends keyof TClient,
> = TClient[TMethod] extends (...args: any[]) => Promise<infer R> ? R : never;

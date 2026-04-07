// Managers
export { WalletManager } from './managers/WalletManager.js';
export { NetworkManager, createNetworkConfig } from './managers/NetworkManager.js';
export { QueryExecutor } from './managers/QueryExecutor.js';
export type { QueryOptions, PaginatedQueryOptions, PaginatedResult } from './managers/QueryExecutor.js';

// Errors
export {
  WalletNotConnectedError,
  WalletNoAccountSelectedError,
  WalletFeatureNotSupportedError,
  WalletAccountNotFoundError,
} from './errors.js';

// Types — Wallet
export type {
  ConnectionStatus,
  WalletState,
  WalletActions,
  SignTransactionInput,
  SignTransactionOutput,
  SignAndExecuteTransactionInput,
  SignAndExecuteTransactionOutput,
  SignPersonalMessageInput,
  SignPersonalMessageOutput,
  ReportTransactionEffectsInput,
  StorageAdapter,
  WalletKitConfig,
} from './types/wallet.js';

// Types — Network
export type {
  NetworkConfig,
  NetworkManagerConfig,
  NetworkState,
} from './types/network.js';

// Types — Query
export type {
  PaginatedRpcMethods,
  MutationRpcMethods,
  QueryKeyFactory,
  ClientMethodNames,
  ClientMethodParams,
  ClientMethodReturn,
} from './types/query.js';
export { queryKeys } from './types/query.js';

// Utilities
export {
  LocalStorageAdapter,
  MemoryStorageAdapter,
} from './utils/storage.js';
export {
  isIotaWallet,
  hasRequiredFeatures,
  filterAndSortWallets,
  getWalletUniqueIdentifier,
  getSupportedIntents,
  IOTA_WALLET_NAME,
  DEFAULT_PREFERRED_WALLETS,
} from './utils/walletFilter.js';

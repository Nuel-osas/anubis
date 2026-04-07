import type {
  Wallet,
  WalletAccount,
  IdentifierString,
} from '@wallet-standard/core';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface WalletState {
  wallets: Wallet[];
  currentWallet: Wallet | null;
  accounts: readonly WalletAccount[];
  currentAccount: WalletAccount | null;
  connectionStatus: ConnectionStatus;
  lastConnectedWalletName: string | null;
  lastConnectedAccountAddress: string | null;
  supportedIntents: string[];
  chain: IdentifierString | undefined;
}

export interface WalletActions {
  connect: (wallet: Wallet, preferredAccount?: WalletAccount) => Promise<void>;
  disconnect: () => Promise<void>;
  switchAccount: (account: WalletAccount) => void;
  setChain: (chain: IdentifierString) => void;
  signTransaction: (input: SignTransactionInput) => Promise<SignTransactionOutput>;
  signAndExecuteTransaction: (
    input: SignAndExecuteTransactionInput,
  ) => Promise<SignAndExecuteTransactionOutput>;
  signPersonalMessage: (
    input: SignPersonalMessageInput,
  ) => Promise<SignPersonalMessageOutput>;
  reportTransactionEffects: (
    input: ReportTransactionEffectsInput,
  ) => Promise<void>;
}

export interface SignTransactionInput {
  transaction: string | Uint8Array | { toJSON(): Promise<string> };
  chain?: IdentifierString;
  account?: WalletAccount;
  signal?: AbortSignal;
}

export interface SignTransactionOutput {
  bytes: string;
  signature: string;
}

export interface SignAndExecuteTransactionInput extends SignTransactionInput {
  options?: Record<string, unknown>;
}

export interface SignAndExecuteTransactionOutput {
  bytes: string;
  signature: string;
  digest: string;
  effects: string;
}

export interface SignPersonalMessageInput {
  message: Uint8Array;
  account?: WalletAccount;
}

export interface SignPersonalMessageOutput {
  bytes: string;
  signature: string;
}

export interface ReportTransactionEffectsInput {
  effects: string;
  account?: WalletAccount;
  chain?: IdentifierString;
}

export interface StorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface WalletKitConfig {
  preferredWallets?: string[];
  requiredFeatures?: string[];
  storage?: StorageAdapter;
  storageKey?: string;
  autoConnect?: boolean;
  chain?: IdentifierString;
}

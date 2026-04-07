import { readable, derived, type Readable } from 'svelte/store';
import {
  WalletManager,
  NetworkManager,
  type WalletKitConfig,
  type WalletState,
  type ConnectionStatus,
  type NetworkConfig,
  type NetworkManagerConfig,
  type NetworkState,
} from '@iota-wallet-kit/core';
import type { Wallet, WalletAccount } from '@wallet-standard/core';

export function createWalletKit(config?: WalletKitConfig) {
  const manager = new WalletManager(config);

  const state: Readable<WalletState> = readable(manager.getState(), (set) => {
    const unsubscribe = manager.subscribe(set);
    return unsubscribe;
  });

  const wallets: Readable<Wallet[]> = derived(state, ($s) => $s.wallets);
  const currentWallet: Readable<Wallet | null> = derived(state, ($s) => $s.currentWallet);
  const accounts: Readable<readonly WalletAccount[]> = derived(state, ($s) => $s.accounts);
  const currentAccount: Readable<WalletAccount | null> = derived(state, ($s) => $s.currentAccount);
  const connectionStatus: Readable<ConnectionStatus> = derived(state, ($s) => $s.connectionStatus);
  const supportedIntents: Readable<string[]> = derived(state, ($s) => $s.supportedIntents);
  const isConnected: Readable<boolean> = derived(state, ($s) => $s.connectionStatus === 'connected');
  const isConnecting: Readable<boolean> = derived(state, ($s) => $s.connectionStatus === 'connecting');
  const isDisconnected: Readable<boolean> = derived(state, ($s) => $s.connectionStatus === 'disconnected');

  return {
    state,
    wallets,
    currentWallet,
    accounts,
    currentAccount,
    connectionStatus,
    supportedIntents,
    isConnected,
    isConnecting,
    isDisconnected,

    connect: (wallet: Wallet, preferredAccount?: WalletAccount) =>
      manager.connect(wallet, preferredAccount),
    disconnect: () => manager.disconnect(),
    switchAccount: (account: WalletAccount) => manager.switchAccount(account),
    setChain: manager.setChain.bind(manager),
    signTransaction: manager.signTransaction.bind(manager),
    signAndExecuteTransaction: manager.signAndExecuteTransaction.bind(manager),
    signPersonalMessage: manager.signPersonalMessage.bind(manager),
    reportTransactionEffects: manager.reportTransactionEffects.bind(manager),

    destroy: () => manager.destroy(),
  };
}

export function createNetworkKit<T extends Record<string, NetworkConfig>>(
  config: NetworkManagerConfig<T>,
  clientFactory?: (url: string) => any,
) {
  const manager = new NetworkManager(config, clientFactory);

  const state: Readable<NetworkState<T>> = readable(manager.getState(), (set) => {
    const unsubscribe = manager.subscribe(set);
    return unsubscribe;
  });

  const currentNetwork: Readable<keyof T & string> = derived(state, ($s) => $s.currentNetwork);
  const networks: Readable<T> = derived(state, ($s) => $s.networks);
  const client: Readable<any> = derived(currentNetwork, ($n) => manager.getClient($n));

  return {
    state,
    currentNetwork,
    networks,
    client,

    selectNetwork: (network: keyof T & string) => manager.selectNetwork(network),
    getClient: (network?: keyof T & string) => manager.getClient(network),
    getNetworkVariable: (name: string, network?: keyof T & string) =>
      manager.getNetworkVariable(name, network),

    destroy: () => manager.destroy(),
  };
}

// --- Query Stores ---

export {
  createIotaClientQuery,
  createIotaClientInfiniteQuery,
  createIotaClientMutation,
} from './query.js';

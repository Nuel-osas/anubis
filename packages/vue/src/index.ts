import {
  ref,
  computed,
  onUnmounted,
  provide,
  inject,
  type Ref,
  type ComputedRef,
  type InjectionKey,
} from 'vue';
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

// --- Injection Keys ---

const WALLET_MANAGER_KEY: InjectionKey<WalletManager> = Symbol('iota-wallet-manager');
const NETWORK_MANAGER_KEY: InjectionKey<NetworkManager> = Symbol('iota-network-manager');

// --- Wallet Provider ---

export function provideWalletManager(config?: WalletKitConfig): WalletManager {
  const manager = new WalletManager(config);
  provide(WALLET_MANAGER_KEY, manager);

  onUnmounted(() => {
    manager.destroy();
  });

  return manager;
}

export function useWalletManager(): WalletManager {
  const manager = inject(WALLET_MANAGER_KEY);
  if (!manager) {
    throw new Error(
      'WalletManager not found. Call provideWalletManager() in a parent component.',
    );
  }
  return manager;
}

// --- Network Provider ---

export function provideNetworkManager<T extends Record<string, NetworkConfig>>(
  config: NetworkManagerConfig<T>,
  clientFactory?: (url: string) => any,
): NetworkManager<T> {
  const manager = new NetworkManager(config, clientFactory);
  provide(NETWORK_MANAGER_KEY, manager);

  onUnmounted(() => {
    manager.destroy();
  });

  return manager;
}

export function useNetworkManager(): NetworkManager {
  const manager = inject(NETWORK_MANAGER_KEY);
  if (!manager) {
    throw new Error(
      'NetworkManager not found. Call provideNetworkManager() in a parent component.',
    );
  }
  return manager;
}

// --- Wallet Composables ---

export function useWallet() {
  const manager = useWalletManager();
  const state = ref<WalletState>(manager.getState()) as Ref<WalletState>;

  const unsubscribe = manager.subscribe((newState) => {
    state.value = newState;
  });

  onUnmounted(unsubscribe);

  const wallets: ComputedRef<Wallet[]> = computed(() => state.value.wallets);
  const currentWallet: ComputedRef<Wallet | null> = computed(() => state.value.currentWallet);
  const accounts: ComputedRef<readonly WalletAccount[]> = computed(() => state.value.accounts);
  const currentAccount: ComputedRef<WalletAccount | null> = computed(() => state.value.currentAccount);
  const connectionStatus: ComputedRef<ConnectionStatus> = computed(() => state.value.connectionStatus);
  const supportedIntents: ComputedRef<string[]> = computed(() => state.value.supportedIntents);
  const isConnected: ComputedRef<boolean> = computed(() => state.value.connectionStatus === 'connected');
  const isConnecting: ComputedRef<boolean> = computed(() => state.value.connectionStatus === 'connecting');
  const isDisconnected: ComputedRef<boolean> = computed(() => state.value.connectionStatus === 'disconnected');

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
  };
}

export function useWallets(): ComputedRef<Wallet[]> {
  const { wallets } = useWallet();
  return wallets;
}

export function useCurrentWallet() {
  const { currentWallet, connectionStatus, supportedIntents, isConnected, isConnecting, isDisconnected } = useWallet();
  return { currentWallet, connectionStatus, supportedIntents, isConnected, isConnecting, isDisconnected };
}

export function useCurrentAccount(): ComputedRef<WalletAccount | null> {
  const { currentAccount } = useWallet();
  return currentAccount;
}

export function useAccounts(): ComputedRef<readonly WalletAccount[]> {
  const { accounts } = useWallet();
  return accounts;
}

export function useConnectionStatus(): ComputedRef<ConnectionStatus> {
  const { connectionStatus } = useWallet();
  return connectionStatus;
}

// --- Network Composables ---

export function useNetwork() {
  const manager = useNetworkManager();
  const state = ref<NetworkState>(manager.getState()) as Ref<NetworkState>;

  const unsubscribe = manager.subscribe((newState) => {
    state.value = newState;
  });

  onUnmounted(unsubscribe);

  const currentNetwork = computed(() => state.value.currentNetwork);
  const networks = computed(() => state.value.networks);

  return {
    currentNetwork,
    networks,
    selectNetwork: (network: string) => manager.selectNetwork(network),
    getClient: (network?: string) => manager.getClient(network),
    getNetworkVariable: (name: string, network?: string) =>
      manager.getNetworkVariable(name, network),
  };
}

export function useIotaClient() {
  const manager = useNetworkManager();
  const networkState = ref<NetworkState>(manager.getState()) as Ref<NetworkState>;

  const unsubscribe = manager.subscribe((newState) => {
    networkState.value = newState;
  });

  onUnmounted(unsubscribe);

  // Reactive: re-evaluates when currentNetwork changes via the subscription
  return computed(() => {
    const _network = networkState.value.currentNetwork; // track reactive dep
    return manager.getClient(_network);
  });
}

// --- Query Composables ---

export {
  useIotaClientQuery,
  useIotaClientSuspenseQuery,
  useIotaClientInfiniteQuery,
  useIotaClientMutation,
  getIotaClientQueryOptions,
} from './query.js';

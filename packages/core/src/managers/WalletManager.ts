import { getWallets } from '@wallet-standard/core';
import type {
  Wallet,
  WalletAccount,
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
  IdentifierString,
} from '@wallet-standard/core';
import { createStore } from 'zustand/vanilla';
import type {
  WalletState,
  WalletKitConfig,
  SignTransactionInput,
  SignTransactionOutput,
  SignAndExecuteTransactionInput,
  SignAndExecuteTransactionOutput,
  SignPersonalMessageInput,
  SignPersonalMessageOutput,
  ReportTransactionEffectsInput,
  StorageAdapter,
} from '../types/index.js';
import {
  WalletNotConnectedError,
  WalletNoAccountSelectedError,
  WalletFeatureNotSupportedError,
  WalletAccountNotFoundError,
} from '../errors.js';
import { LocalStorageAdapter } from '../utils/storage.js';
import { filterAndSortWallets, getSupportedIntents } from '../utils/walletFilter.js';

const DEFAULT_STORAGE_KEY = 'iota-wallet-kit:wallet-connection-info';

type InternalState = WalletState & {
  connect: (wallet: Wallet, preferredAccount?: WalletAccount) => Promise<void>;
  disconnect: () => Promise<void>;
  switchAccount: (account: WalletAccount) => void;
  setChain: (chain: IdentifierString) => void;
};

export class WalletManager {
  private store;
  private config: Required<Pick<WalletKitConfig, 'autoConnect' | 'storageKey'>> & WalletKitConfig;
  private storage: StorageAdapter;
  private unsubscribeWalletEvents: (() => void) | null = null;
  private unsubscribeRegistry: (() => void) | null = null;

  constructor(config: WalletKitConfig = {}) {
    this.config = {
      autoConnect: config.autoConnect ?? true,
      storageKey: config.storageKey ?? DEFAULT_STORAGE_KEY,
      ...config,
    };
    this.storage = config.storage ?? new LocalStorageAdapter();

    const persisted = this.loadPersistedState();

    this.store = createStore<InternalState>((set, get) => ({
      wallets: [],
      currentWallet: null,
      accounts: [],
      currentAccount: null,
      connectionStatus: 'disconnected',
      lastConnectedWalletName: persisted.walletName,
      lastConnectedAccountAddress: persisted.accountAddress,
      supportedIntents: [],
      chain: config.chain,

      connect: async (wallet: Wallet, preferredAccount?: WalletAccount) => {
        try {
          set({ connectionStatus: 'connecting' });

          const connectFeature = wallet.features[
            'standard:connect'
          ] as StandardConnectFeature['standard:connect'];

          const { accounts } = await connectFeature.connect();

          const iotaAccounts = accounts.filter((a) =>
            a.chains.some((c) => c.startsWith('iota:')),
          );

          // Prefer: explicitly requested > last connected address > first account
          let selectedAccount: WalletAccount | null = null;
          if (preferredAccount) {
            selectedAccount =
              iotaAccounts.find((a) => a.address === preferredAccount.address) ?? null;
          }
          if (!selectedAccount && persisted.accountAddress) {
            selectedAccount =
              iotaAccounts.find((a) => a.address === persisted.accountAddress) ?? null;
          }
          if (!selectedAccount) {
            selectedAccount = iotaAccounts[0] ?? null;
          }

          const intents = getSupportedIntents(wallet);

          set({
            currentWallet: wallet,
            accounts: iotaAccounts,
            currentAccount: selectedAccount,
            connectionStatus: 'connected',
            lastConnectedWalletName: wallet.name,
            lastConnectedAccountAddress: selectedAccount?.address ?? null,
            supportedIntents: intents,
          });

          this.persistState(wallet.name, selectedAccount?.address ?? null);
          this.subscribeToWalletEvents(wallet);
        } catch (error) {
          set({ connectionStatus: 'disconnected' });
          throw error;
        }
      },

      disconnect: async () => {
        const { currentWallet } = get();
        if (currentWallet) {
          const disconnectFeature = currentWallet.features[
            'standard:disconnect'
          ] as StandardDisconnectFeature['standard:disconnect'] | undefined;

          if (disconnectFeature) {
            await disconnectFeature.disconnect();
          }
        }

        this.unsubscribeFromWalletEvents();
        this.clearPersistedState();

        set({
          currentWallet: null,
          accounts: [],
          currentAccount: null,
          connectionStatus: 'disconnected',
          lastConnectedWalletName: null,
          lastConnectedAccountAddress: null,
          supportedIntents: [],
        });
      },

      switchAccount: (account: WalletAccount) => {
        const { accounts } = get();
        const found = accounts.find((a) => a.address === account.address);
        if (!found) {
          throw new WalletAccountNotFoundError(account.address);
        }
        set({
          currentAccount: found,
          lastConnectedAccountAddress: found.address,
        });
        const { lastConnectedWalletName } = get();
        if (lastConnectedWalletName) {
          this.persistState(lastConnectedWalletName, found.address);
        }
      },

      setChain: (chain: IdentifierString) => {
        set({ chain });
      },
    }));

    this.startWalletDiscovery();

    if (this.config.autoConnect) {
      this.tryAutoConnect();
    }
  }

  // --- Public API: State ---

  getState(): WalletState {
    const s = this.store.getState();
    return {
      wallets: s.wallets,
      currentWallet: s.currentWallet,
      accounts: s.accounts,
      currentAccount: s.currentAccount,
      connectionStatus: s.connectionStatus,
      lastConnectedWalletName: s.lastConnectedWalletName,
      lastConnectedAccountAddress: s.lastConnectedAccountAddress,
      supportedIntents: s.supportedIntents,
      chain: s.chain,
    };
  }

  subscribe(listener: (state: WalletState) => void): () => void {
    return this.store.subscribe((state) => {
      listener({
        wallets: state.wallets,
        currentWallet: state.currentWallet,
        accounts: state.accounts,
        currentAccount: state.currentAccount,
        connectionStatus: state.connectionStatus,
        lastConnectedWalletName: state.lastConnectedWalletName,
        lastConnectedAccountAddress: state.lastConnectedAccountAddress,
        supportedIntents: state.supportedIntents,
        chain: state.chain,
      });
    });
  }

  // --- Public API: Wallet Actions ---

  async connect(wallet: Wallet, preferredAccount?: WalletAccount): Promise<void> {
    return this.store.getState().connect(wallet, preferredAccount);
  }

  async disconnect(): Promise<void> {
    return this.store.getState().disconnect();
  }

  switchAccount(account: WalletAccount): void {
    this.store.getState().switchAccount(account);
  }

  setChain(chain: IdentifierString): void {
    this.store.getState().setChain(chain);
  }

  getWallets(): Wallet[] {
    return this.store.getState().wallets;
  }

  // --- Public API: Signing ---

  async signTransaction(input: SignTransactionInput): Promise<SignTransactionOutput> {
    const { currentWallet, currentAccount, chain } = this.store.getState();
    this.assertConnected(currentWallet, currentAccount);

    const account = input.account ?? currentAccount!;
    const targetChain = this.resolveChain(input.chain, chain, account);

    this.assertFeature(currentWallet!, 'iota:signTransaction');
    const feature = currentWallet!.features['iota:signTransaction'] as any;

    const transaction = await this.normalizeTransaction(input.transaction);

    const result = await feature.signTransaction({
      transaction,
      account,
      chain: targetChain as IdentifierString,
      signal: input.signal,
    });

    return { bytes: result.bytes, signature: result.signature };
  }

  async signAndExecuteTransaction(
    input: SignAndExecuteTransactionInput,
  ): Promise<SignAndExecuteTransactionOutput> {
    const { currentWallet, currentAccount, chain } = this.store.getState();
    this.assertConnected(currentWallet, currentAccount);

    const account = input.account ?? currentAccount!;
    const targetChain = this.resolveChain(input.chain, chain, account);

    this.assertFeature(currentWallet!, 'iota:signAndExecuteTransaction');
    const feature = currentWallet!.features['iota:signAndExecuteTransaction'] as any;

    const transaction = await this.normalizeTransaction(input.transaction);

    const result = await feature.signAndExecuteTransaction({
      transaction,
      account,
      chain: targetChain as IdentifierString,
      signal: input.signal,
      options: input.options,
    });

    // Auto-report effects
    if (result.effects) {
      await this.reportTransactionEffects({
        effects: result.effects,
        account,
        chain: targetChain,
      }).catch(() => {});
    }

    return {
      bytes: result.bytes,
      signature: result.signature,
      digest: result.digest,
      effects: result.effects,
    };
  }

  async signPersonalMessage(
    input: SignPersonalMessageInput,
  ): Promise<SignPersonalMessageOutput> {
    const { currentWallet, currentAccount } = this.store.getState();
    this.assertConnected(currentWallet, currentAccount);

    const account = input.account ?? currentAccount!;

    this.assertFeature(currentWallet!, 'iota:signPersonalMessage');
    const feature = currentWallet!.features['iota:signPersonalMessage'] as any;

    const result = await feature.signPersonalMessage({
      message: input.message,
      account,
    });

    return { bytes: result.bytes, signature: result.signature };
  }

  async reportTransactionEffects(input: ReportTransactionEffectsInput): Promise<void> {
    const { currentWallet, currentAccount, chain } = this.store.getState();
    if (!currentWallet || !currentAccount) return;

    const feature = currentWallet.features['iota:reportTransactionEffects'] as any;
    if (!feature) return;

    const account = input.account ?? currentAccount;
    const targetChain = this.resolveChain(input.chain, chain, account);

    await feature.reportTransactionEffects({
      account,
      chain: targetChain as IdentifierString,
      effects: input.effects,
    });
  }

  // --- Public API: Lifecycle ---

  destroy(): void {
    this.unsubscribeFromWalletEvents();
    this.unsubscribeRegistry?.();
    this.unsubscribeRegistry = null;
  }

  // --- Internal: Assertions ---

  private assertConnected(
    wallet: Wallet | null,
    account: WalletAccount | null,
  ): asserts wallet is Wallet {
    if (!wallet) {
      throw new WalletNotConnectedError();
    }
    if (!account) {
      throw new WalletNoAccountSelectedError();
    }
  }

  private resolveChain(
    inputChain: IdentifierString | undefined,
    stateChain: IdentifierString | undefined,
    account: WalletAccount,
  ): IdentifierString {
    if (inputChain) return inputChain;
    if (stateChain) return stateChain;
    const firstChain = account.chains[0];
    if (!firstChain) {
      throw new Error(
        `No chain available. Account "${account.address}" has no chains. Set a chain via config or setChain().`,
      );
    }
    return firstChain as IdentifierString;
  }

  private assertFeature(wallet: Wallet, featureName: string): void {
    if (!(featureName in wallet.features)) {
      throw new WalletFeatureNotSupportedError(wallet.name, featureName);
    }
  }

  // --- Internal: Transaction normalization ---

  private async normalizeTransaction(
    transaction: string | Uint8Array | { toJSON(): Promise<string> },
  ): Promise<{ toJSON(): Promise<string> }> {
    if (typeof transaction === 'string') {
      return { toJSON: async () => transaction };
    }
    if (transaction instanceof Uint8Array) {
      // Base64 encode raw bytes — the wallet standard expects base64, not raw binary
      const base64 = this.uint8ArrayToBase64(transaction);
      return { toJSON: async () => base64 };
    }
    return transaction;
  }

  private uint8ArrayToBase64(bytes: Uint8Array): string {
    // Use btoa where available (browser), fallback to Buffer (Node)
    if (typeof btoa === 'function') {
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(bytes).toString('base64');
    }
    throw new Error('No base64 encoder available. Pass a base64 string or a Transaction object with toJSON().');
  }

  // --- Internal: Wallet Discovery ---

  private startWalletDiscovery(): void {
    const { get, on } = getWallets();

    const updateWallets = () => {
      const allWallets = get();
      const filtered = filterAndSortWallets(
        allWallets,
        this.config.preferredWallets,
        this.config.requiredFeatures,
      );
      this.store.setState({ wallets: filtered });
    };

    updateWallets();

    const unregister = on('register', updateWallets);
    const unUnregister = on('unregister', updateWallets);
    this.unsubscribeRegistry = () => {
      unregister();
      unUnregister();
    };
  }

  // --- Internal: Wallet Events ---

  private subscribeToWalletEvents(wallet: Wallet): void {
    this.unsubscribeFromWalletEvents();

    const eventsFeature = wallet.features[
      'standard:events'
    ] as StandardEventsFeature['standard:events'] | undefined;

    if (eventsFeature) {
      this.unsubscribeWalletEvents = eventsFeature.on('change', (changes) => {
        if (changes.accounts || changes.chains) {
          this.refreshAccounts(wallet);
        }

        if (changes.features) {
          const intents = getSupportedIntents(wallet);
          this.store.setState({ supportedIntents: intents });
        }
      });
    }
  }

  private refreshAccounts(wallet: Wallet): void {
    const accounts = wallet.accounts.filter((a) =>
      a.chains.some((c) => c.startsWith('iota:')),
    );
    const { currentAccount } = this.store.getState();
    const stillExists =
      currentAccount &&
      accounts.some((a) => a.address === currentAccount.address);

    this.store.setState({
      accounts,
      currentAccount: stillExists ? currentAccount : accounts[0] ?? null,
    });
  }

  private unsubscribeFromWalletEvents(): void {
    this.unsubscribeWalletEvents?.();
    this.unsubscribeWalletEvents = null;
  }

  // --- Internal: Auto-connect ---

  private async tryAutoConnect(): Promise<void> {
    const persisted = this.loadPersistedState();
    if (!persisted.walletName) return;

    await new Promise((resolve) => setTimeout(resolve, 100));

    const { wallets } = this.store.getState();
    const wallet = wallets.find((w) => w.name === persisted.walletName);
    if (wallet) {
      try {
        await this.connect(wallet);
      } catch {
        this.clearPersistedState();
      }
    }
  }

  // --- Internal: Persistence ---

  private persistState(walletName: string, accountAddress: string | null): void {
    const data = JSON.stringify({ walletName, accountAddress });
    this.storage.set(this.config.storageKey, data);
  }

  private loadPersistedState(): { walletName: string | null; accountAddress: string | null } {
    const raw = this.storage.get(this.config.storageKey);
    if (!raw) return { walletName: null, accountAddress: null };

    try {
      const parsed = JSON.parse(raw);
      return {
        walletName: parsed.walletName ?? null,
        accountAddress: parsed.accountAddress ?? null,
      };
    } catch {
      // Handle legacy format (plain wallet name string)
      return { walletName: raw, accountAddress: null };
    }
  }

  private clearPersistedState(): void {
    this.storage.remove(this.config.storageKey);
  }
}

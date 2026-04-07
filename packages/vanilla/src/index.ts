import {
  WalletManager,
  NetworkManager,
  type WalletKitConfig,
  type WalletState,
  type NetworkConfig,
  type NetworkManagerConfig,
  type NetworkState,
  type ReportTransactionEffectsInput,
} from '@iota-wallet-kit/core';
import type { Wallet, WalletAccount } from '@wallet-standard/core';

export type WalletEventHandler = (state: WalletState) => void;
export type NetworkEventHandler = (state: NetworkState) => void;

export class IotaWalletKit {
  private manager: WalletManager;
  private walletListeners = new Set<WalletEventHandler>();
  private unsubscribeWallet: (() => void) | null = null;

  private networkManager: NetworkManager | null = null;
  private networkListeners = new Set<NetworkEventHandler>();
  private unsubscribeNetwork: (() => void) | null = null;

  constructor(
    walletConfig?: WalletKitConfig,
    networkConfig?: { config: NetworkManagerConfig; clientFactory?: (url: string) => any },
  ) {
    this.manager = new WalletManager(walletConfig);

    this.unsubscribeWallet = this.manager.subscribe((state) => {
      for (const listener of this.walletListeners) {
        listener(state);
      }
    });

    if (networkConfig) {
      this.networkManager = new NetworkManager(
        networkConfig.config,
        networkConfig.clientFactory,
      );

      this.unsubscribeNetwork = this.networkManager.subscribe((state) => {
        for (const listener of this.networkListeners) {
          listener(state);
        }
      });
    }
  }

  // --- Wallet ---

  getWalletState(): WalletState {
    return this.manager.getState();
  }

  onWalletChange(handler: WalletEventHandler): () => void {
    this.walletListeners.add(handler);
    return () => this.walletListeners.delete(handler);
  }

  async connect(wallet: Wallet, preferredAccount?: WalletAccount): Promise<void> {
    return this.manager.connect(wallet, preferredAccount);
  }

  async disconnect(): Promise<void> {
    return this.manager.disconnect();
  }

  switchAccount(account: WalletAccount): void {
    this.manager.switchAccount(account);
  }

  getWallets(): Wallet[] {
    return this.manager.getWallets();
  }

  setChain(chain: string): void {
    this.manager.setChain(chain as any);
  }

  signTransaction = this.manager.signTransaction.bind(this.manager);
  signAndExecuteTransaction = this.manager.signAndExecuteTransaction.bind(this.manager);
  signPersonalMessage = this.manager.signPersonalMessage.bind(this.manager);

  async reportTransactionEffects(input: ReportTransactionEffectsInput): Promise<void> {
    return this.manager.reportTransactionEffects(input);
  }

  // --- Network ---

  getNetworkState(): NetworkState | null {
    return this.networkManager?.getState() ?? null;
  }

  onNetworkChange(handler: NetworkEventHandler): () => void {
    this.networkListeners.add(handler);
    return () => this.networkListeners.delete(handler);
  }

  selectNetwork(network: string): void {
    if (!this.networkManager) {
      throw new Error('No network config provided. Pass networkConfig to constructor.');
    }
    this.networkManager.selectNetwork(network);
  }

  getClient(network?: string): any {
    if (!this.networkManager) {
      throw new Error('No network config provided. Pass networkConfig to constructor.');
    }
    return this.networkManager.getClient(network);
  }

  getNetworkVariable(name: string, network?: string): unknown {
    if (!this.networkManager) {
      throw new Error('No network config provided. Pass networkConfig to constructor.');
    }
    return this.networkManager.getNetworkVariable(name, network);
  }

  // --- Queries ---

  /**
   * Call any IotaClient RPC method by name.
   * This is the vanilla equivalent of useIotaClientQuery — no caching, just a direct call.
   */
  async query<TResult = unknown>(
    method: string,
    params?: Record<string, unknown>,
    options?: { signal?: AbortSignal },
  ): Promise<TResult> {
    const client = this.getClient();
    const fn = client[method];
    if (typeof fn !== 'function') {
      throw new Error(`IotaClient has no method "${method}"`);
    }
    return fn.call(client, { ...params, signal: options?.signal });
  }

  /**
   * Call a paginated IotaClient method, returning a single page.
   */
  async paginatedQuery<TResult = unknown>(
    method: string,
    params?: Record<string, unknown> & { cursor?: string | null; limit?: number },
    options?: { signal?: AbortSignal },
  ): Promise<{ data: TResult[]; nextCursor: string | null; hasNextPage: boolean }> {
    const result = await this.query<any>(method, params, options);
    return {
      data: result.data ?? [],
      nextCursor: result.nextCursor ?? null,
      hasNextPage: result.hasNextPage ?? false,
    };
  }

  /**
   * Fetch ALL pages of a paginated method.
   */
  async fetchAllPages<TResult = unknown>(
    method: string,
    params?: Record<string, unknown>,
    options?: { signal?: AbortSignal; maxPages?: number },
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

  // --- Lifecycle ---

  destroy(): void {
    this.unsubscribeWallet?.();
    this.unsubscribeNetwork?.();
    this.walletListeners.clear();
    this.networkListeners.clear();
    this.manager.destroy();
    this.networkManager?.destroy();
  }
}

export function createWalletKit(
  walletConfig?: WalletKitConfig,
  networkConfig?: { config: NetworkManagerConfig; clientFactory?: (url: string) => any },
): IotaWalletKit {
  return new IotaWalletKit(walletConfig, networkConfig);
}

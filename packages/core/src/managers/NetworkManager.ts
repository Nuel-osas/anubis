import { createStore } from 'zustand/vanilla';
import type { NetworkConfig, NetworkManagerConfig, NetworkState } from '../types/index.js';

export class NetworkManager<
  T extends Record<string, NetworkConfig> = Record<string, NetworkConfig>,
> {
  private store;
  private clients = new Map<string, any>();
  private clientFactory: (url: string) => any;
  private config: NetworkManagerConfig<T>;

  constructor(
    config: NetworkManagerConfig<T>,
    clientFactory?: (url: string) => any,
  ) {
    this.config = config;
    this.clientFactory = clientFactory ?? ((url: string) => {
      throw new Error(
        `No client factory provided. Pass a clientFactory to NetworkManager or call setClientFactory(). URL: ${url}`,
      );
    });

    this.store = createStore<NetworkState<T>>(() => ({
      currentNetwork: config.defaultNetwork,
      networks: config.networks,
    }));
  }

  setClientFactory(factory: (url: string) => any): void {
    this.clientFactory = factory;
    this.clients.clear();
  }

  getState(): NetworkState<T> {
    return this.store.getState();
  }

  subscribe(listener: (state: NetworkState<T>) => void): () => void {
    return this.store.subscribe(listener);
  }

  getCurrentNetwork(): keyof T & string {
    return this.store.getState().currentNetwork;
  }

  getNetworkConfig(network?: keyof T & string): NetworkConfig {
    const key = network ?? this.getCurrentNetwork();
    this.assertValidNetwork(key);
    return this.store.getState().networks[key];
  }

  getNetworkVariable<K extends string>(
    variableName: K,
    network?: keyof T & string,
  ): unknown {
    const config = this.getNetworkConfig(network);
    return config.variables?.[variableName];
  }

  selectNetwork(network: keyof T & string): void {
    this.assertValidNetwork(network);
    this.store.setState({ currentNetwork: network });
    this.config.onNetworkChange?.(network);
  }

  getClient(network?: keyof T & string): any {
    const key = network ?? this.getCurrentNetwork();
    this.assertValidNetwork(key);
    const config = this.store.getState().networks[key];

    let client = this.clients.get(key as string);
    if (!client) {
      client = this.clientFactory(config.url);
      this.clients.set(key as string, client);
    }
    return client;
  }

  private assertValidNetwork(network: keyof T & string): void {
    const { networks } = this.store.getState();
    if (!(network in networks)) {
      throw new Error(`Unknown network: "${String(network)}". Available: ${Object.keys(networks).join(', ')}`);
    }
  }

  destroy(): void {
    this.clients.clear();
  }
}

export function createNetworkConfig<T extends Record<string, NetworkConfig>>(
  networks: T,
  defaultNetwork: keyof T & string,
): NetworkManagerConfig<T> {
  return { networks, defaultNetwork };
}

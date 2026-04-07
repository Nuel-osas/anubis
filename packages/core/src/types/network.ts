export interface NetworkConfig {
  url: string;
  variables?: Record<string, unknown>;
}

export interface NetworkManagerConfig<
  T extends Record<string, NetworkConfig> = Record<string, NetworkConfig>,
> {
  networks: T;
  defaultNetwork: keyof T & string;
  onNetworkChange?: (network: keyof T & string) => void;
}

export interface NetworkState<
  T extends Record<string, NetworkConfig> = Record<string, NetworkConfig>,
> {
  currentNetwork: keyof T & string;
  networks: T;
}

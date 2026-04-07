import type { Wallet } from '@wallet-standard/core';

const IOTA_CHAINS_PREFIX = 'iota:';
const DEFAULT_REQUIRED_FEATURES = [
  'standard:connect',
  'standard:events',
] as const;

export const IOTA_WALLET_NAME = 'IOTA Wallet';
export const DEFAULT_PREFERRED_WALLETS = [IOTA_WALLET_NAME];

export function isIotaWallet(wallet: Wallet): boolean {
  return wallet.chains.some((chain) => chain.startsWith(IOTA_CHAINS_PREFIX));
}

export function hasRequiredFeatures(
  wallet: Wallet,
  requiredFeatures: string[] = [...DEFAULT_REQUIRED_FEATURES],
): boolean {
  const walletFeatures = Object.keys(wallet.features);
  return requiredFeatures.every((feature) => walletFeatures.includes(feature));
}

export function getWalletUniqueIdentifier(wallet: Wallet): string {
  return (wallet as any).id ?? wallet.name;
}

export function getSupportedIntents(wallet: Wallet): string[] {
  return Object.keys(wallet.features).filter((f) => f.startsWith('iota:'));
}

export function filterAndSortWallets(
  wallets: readonly Wallet[],
  preferredWallets: string[] = DEFAULT_PREFERRED_WALLETS,
  requiredFeatures?: string[],
): Wallet[] {
  const compatible = wallets.filter(
    (w) => isIotaWallet(w) && hasRequiredFeatures(w, requiredFeatures),
  );

  return compatible.sort((a, b) => {
    const aIndex = preferredWallets.indexOf(a.name);
    const bIndex = preferredWallets.indexOf(b.name);
    const aPreferred = aIndex !== -1 ? aIndex : Infinity;
    const bPreferred = bIndex !== -1 ? bIndex : Infinity;
    return aPreferred - bPreferred;
  });
}

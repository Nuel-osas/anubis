export class WalletNotConnectedError extends Error {
  constructor(message = 'No wallet connected. Call connect() first.') {
    super(message);
    this.name = 'WalletNotConnectedError';
  }
}

export class WalletNoAccountSelectedError extends Error {
  constructor(message = 'No account selected. Connect a wallet or call switchAccount().') {
    super(message);
    this.name = 'WalletNoAccountSelectedError';
  }
}

export class WalletFeatureNotSupportedError extends Error {
  constructor(walletName: string, featureName: string) {
    super(`Wallet "${walletName}" does not support "${featureName}".`);
    this.name = 'WalletFeatureNotSupportedError';
  }
}

export class WalletAccountNotFoundError extends Error {
  constructor(address: string) {
    super(`Account with address "${address}" not found in connected wallet.`);
    this.name = 'WalletAccountNotFoundError';
  }
}

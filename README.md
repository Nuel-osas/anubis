# IOTA Wallet Kit

**Headless, framework-agnostic wallet adapter for IOTA Move.**

IOTA's official dApp toolkit only works with React. If you're building with Vue, Svelte, Angular, or vanilla JS — you're on your own. IOTA Wallet Kit fixes that.

One core. Any framework. Zero opinions on UI.

## The Problem

Every IOTA Move dApp needs wallet connection. The official `@iota/dapp-kit` is locked to React (React context, TanStack Query, Radix UI). Developers using other frameworks must build their own wallet integration from scratch — duplicating the same connection logic, state management, and event handling that React devs get for free.

This is the same fragmentation pattern that led to [Hermis](https://github.com/nicvit/hermis) on Solana ($65K grant) — and IOTA Move's ecosystem is even earlier, making the gap more acute.

## Architecture

```
┌──────────────────────────────────────────────────┐
│               Your dApp (any framework)          │
├───────────┬───────────┬───────────┬──────────────┤
│   React   │    Vue    │  Svelte   │   Vanilla    │
│ (planned) │ bindings  │  stores   │   wrapper    │
│           │ + query   │ + query   │  + query     │
├───────────┴───────────┴───────────┴──────────────┤
│              @iota-wallet-kit/core                │
│  WalletManager | NetworkManager | QueryExecutor  │
│  Discovery | State | Events | Errors | Storage   │
├──────────────────────────────────────────────────┤
│   @iota/wallet-standard  |  @iota/iota-sdk       │
└──────────────────────────────────────────────────┘
```

## Packages

| Package | Description | Status |
|---------|-------------|--------|
| `@iota-wallet-kit/core` | Headless WalletManager, NetworkManager, QueryExecutor, errors, storage | v0.1 |
| `@iota-wallet-kit/vue` | Vue 3 composables + TanStack Vue Query integration | v0.1 |
| `@iota-wallet-kit/svelte` | Svelte stores + TanStack Svelte Query integration | v0.1 |
| `@iota-wallet-kit/vanilla` | Plain JS event-driven wrapper with promise-based queries | v0.1 |
| `@iota-wallet-kit/react` | React hooks (planned) | planned |

## Feature Parity with @iota/dapp-kit

Full non-UI feature parity with the official React-only kit:

**Wallet Layer**
- Connect, disconnect, auto-reconnect (persists wallet name + account address)
- Wallet discovery via Wallet Standard with preferred wallet sorting
- Account switching with persistence
- Sign transaction, sign & execute, sign personal message
- Report transaction effects (standalone + automatic after signAndExecute)
- Chain tracking and switching
- Supported intents detection
- Wallet event handling (account changes, feature changes, register/unregister)
- 4 typed error classes: `WalletNotConnectedError`, `WalletNoAccountSelectedError`, `WalletFeatureNotSupportedError`, `WalletAccountNotFoundError`

**Client/Network Layer**
- `NetworkManager` — create and cache IotaClient instances per network
- `createNetworkConfig` — define multi-network configs with typed variables
- Network switching with client auto-creation
- Per-network variables (contract addresses, API keys, etc.)

**Query Layer**
- Vue: `useIotaClientQuery`, `useIotaClientSuspenseQuery`, `useIotaClientInfiniteQuery`, `useIotaClientMutation`, `getIotaClientQueryOptions`
- Svelte: `createIotaClientQuery`, `createIotaClientInfiniteQuery`, `createIotaClientMutation`
- Vanilla: `query()`, `paginatedQuery()`, `fetchAllPages()`
- Core: `QueryExecutor` class + `queryKeys` factory for cache key generation

**Intentionally Not Included (headless)**
- UI components (ConnectModal, ConnectButton, AccountDropdownMenu)
- Themes (light/dark)
- CSS / styling

## Quick Start

### Core (any environment)

```ts
import { WalletManager, NetworkManager, createNetworkConfig } from '@iota-wallet-kit/core';
import { IotaClient } from '@iota/iota-sdk/client';

// Network setup
const networkManager = new NetworkManager(
  {
    networks: {
      mainnet: { url: 'https://api.mainnet.iota.cafe', variables: { explorerUrl: 'https://explorer.iota.cafe' } },
      testnet: { url: 'https://api.testnet.iota.cafe', variables: { explorerUrl: 'https://explorer.testnet.iota.cafe' } },
    },
    defaultNetwork: 'mainnet',
  },
  (url) => new IotaClient({ url }),
);

// Wallet setup
const wallet = new WalletManager({
  autoConnect: true,
  preferredWallets: ['IOTA Wallet'],
  chain: 'iota:mainnet',
});

// Connect
const wallets = wallet.getWallets();
await wallet.connect(wallets[0]);

// Query via client
const client = networkManager.getClient();
const balance = await client.getBalance({ owner: wallet.getState().currentAccount.address });

// Sign and execute
const result = await wallet.signAndExecuteTransaction({
  transaction: txBytes,
});

// Switch network
networkManager.selectNetwork('testnet');

// Subscribe to state changes
wallet.subscribe((state) => {
  console.log(state.connectionStatus, state.currentAccount?.address);
});
```

### Vue 3

```vue
<script setup>
import { provideWalletManager, provideNetworkManager, useWallet, useIotaClientQuery } from '@iota-wallet-kit/vue';
import { IotaClient } from '@iota/iota-sdk/client';

provideWalletManager({ autoConnect: true });
provideNetworkManager(
  {
    networks: {
      mainnet: { url: 'https://api.mainnet.iota.cafe' },
      testnet: { url: 'https://api.testnet.iota.cafe' },
    },
    defaultNetwork: 'mainnet',
  },
  (url) => new IotaClient({ url }),
);

const { wallets, currentAccount, isConnected, connect, disconnect } = useWallet();

// Type-safe RPC query — auto-caches, auto-refetches on network change
const { data: balance } = useIotaClientQuery('getBalance', {
  owner: currentAccount.value?.address,
});

// Paginated query with infinite scroll
const { data: objects, fetchNextPage, hasNextPage } = useIotaClientInfiniteQuery(
  'getOwnedObjects',
  { owner: currentAccount.value?.address },
);
</script>

<template>
  <div v-if="isConnected">
    <p>Balance: {{ balance?.totalBalance }}</p>
    <button @click="disconnect()">Disconnect</button>
  </div>
  <div v-else>
    <button v-for="w in wallets" :key="w.name" @click="connect(w)">
      {{ w.name }}
    </button>
  </div>
</template>
```

### Svelte

```svelte
<script>
  import { createWalletKit, createNetworkKit, createIotaClientQuery } from '@iota-wallet-kit/svelte';
  import { IotaClient } from '@iota/iota-sdk/client';

  const wallet = createWalletKit({ autoConnect: true });
  const network = createNetworkKit(
    {
      networks: {
        mainnet: { url: 'https://api.mainnet.iota.cafe' },
        testnet: { url: 'https://api.testnet.iota.cafe' },
      },
      defaultNetwork: 'mainnet',
    },
    (url) => new IotaClient({ url }),
  );

  const { currentAccount, isConnected, wallets } = wallet;

  // Reactive query — updates when network or params change
  const balance = createIotaClientQuery(network, 'getBalance', {
    owner: $currentAccount?.address,
  });
</script>

{#if $isConnected}
  <p>Balance: {$balance.data?.totalBalance}</p>
  <button on:click={() => wallet.disconnect()}>Disconnect</button>
{:else}
  {#each $wallets as w}
    <button on:click={() => wallet.connect(w)}>{w.name}</button>
  {/each}
{/if}
```

### Vanilla JS

```js
import { createWalletKit } from '@iota-wallet-kit/vanilla';
import { IotaClient } from '@iota/iota-sdk/client';

const kit = createWalletKit(
  { autoConnect: true },
  {
    config: {
      networks: {
        mainnet: { url: 'https://api.mainnet.iota.cafe' },
        testnet: { url: 'https://api.testnet.iota.cafe' },
      },
      defaultNetwork: 'mainnet',
    },
    clientFactory: (url) => new IotaClient({ url }),
  },
);

// Direct RPC queries
const balance = await kit.query('getBalance', { owner: address });

// Paginated queries
const { data: coins, hasNextPage, nextCursor } = await kit.paginatedQuery('getCoins', {
  owner: address,
  limit: 10,
});

// Fetch all pages at once
const allObjects = await kit.fetchAllPages('getOwnedObjects', { owner: address });

// Event-driven state updates
kit.onWalletChange((state) => {
  document.getElementById('status').textContent = state.connectionStatus;
  document.getElementById('address').textContent = state.currentAccount?.address ?? '';
});

kit.onNetworkChange((state) => {
  document.getElementById('network').textContent = state.currentNetwork;
});
```

## Configuration

### Wallet Config

```ts
const wallet = new WalletManager({
  preferredWallets: ['IOTA Wallet', 'Nightly'],    // Wallet priority order
  requiredFeatures: ['iota:signTransaction'],        // Filter wallets by features
  storage: new MemoryStorageAdapter(),               // Custom storage (default: localStorage)
  storageKey: 'my-app:wallet',                       // Persistence key
  autoConnect: true,                                 // Auto-reconnect on init (default: true)
  chain: 'iota:mainnet',                             // Default chain for transactions
});
```

### Network Config

```ts
const network = new NetworkManager(
  {
    networks: {
      mainnet: {
        url: 'https://api.mainnet.iota.cafe',
        variables: {
          packageId: '0xabc...',
          explorerUrl: 'https://explorer.iota.cafe',
        },
      },
      testnet: {
        url: 'https://api.testnet.iota.cafe',
        variables: {
          packageId: '0xdef...',
          explorerUrl: 'https://explorer.testnet.iota.cafe',
        },
      },
    },
    defaultNetwork: 'mainnet',
    onNetworkChange: (network) => console.log('Switched to', network),
  },
  (url) => new IotaClient({ url }),
);

// Access per-network variables
const packageId = network.getNetworkVariable('packageId'); // '0xabc...'
network.selectNetwork('testnet');
const testPackageId = network.getNetworkVariable('packageId'); // '0xdef...'
```

## Error Handling

```ts
import {
  WalletNotConnectedError,
  WalletNoAccountSelectedError,
  WalletFeatureNotSupportedError,
  WalletAccountNotFoundError,
} from '@iota-wallet-kit/core';

try {
  await wallet.signTransaction({ transaction: tx });
} catch (error) {
  if (error instanceof WalletNotConnectedError) {
    // Prompt user to connect
  } else if (error instanceof WalletFeatureNotSupportedError) {
    // Wallet doesn't support this operation
  }
}
```

## Why Not Just Use @iota/dapp-kit?

| Feature | @iota/dapp-kit | @iota-wallet-kit |
|---------|---------------|-----------------|
| React | Yes | Planned |
| Vue | No | Yes |
| Svelte | No | Yes |
| Angular | No | Yes (via vanilla) |
| Vanilla JS | No | Yes |
| SSR-safe | Partial | Yes |
| UI components | Bundled (Radix) | None (headless) |
| Network management | Yes | Yes |
| RPC queries | Yes (React only) | Yes (Vue, Svelte, Vanilla) |
| Wallet errors | Yes | Yes (same 4 classes) |
| Auto-connect | Wallet name only | Wallet name + account address |
| Bundle size | Heavy | Minimal |

## License

Apache-2.0

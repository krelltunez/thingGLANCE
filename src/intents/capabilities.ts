// Protocol feature negotiation (glance-apps/glance-intents#24), the receiving
// half. Before each poll reads anything, this device announces what its
// intents package accepts (beginReceive): a record at the server's
// capabilities endpoint for app.thingglance and this device, sealed with the
// vault intents key. Without the key nothing is written: a record never goes
// out in plaintext, since everything thingGLANCE puts on the vault is sealed.
//
// A failed write never stops the poll; it is retried on the next one, and
// until then senders only see fewer records, which keeps them conservative.
//
// thingGLANCE has no sending half: its creates carry none of the negotiated
// fields, so there is nothing to check before sending.

import {
  beginReceive,
  deriveEnvelopeKey,
  parseVaultCapabilityList,
  type CapabilityStore,
  type DeriveKey,
  type Receiver,
} from '@glance-apps/intents'
import { createVaultClient, type VaultClient } from '@glance-apps/sync'
import { shellFetchImpl } from '@/sync/shellFetch'
import { getVaultConfig } from '@/sync/vaultConfig'
import { SOURCE_APP } from './config'
import { loadIntentsRootKey } from './keyStore'

export interface CapabilitiesConn { vaultUrl: string; vaultToken: string; accountId: string }

/**
 * A CapabilityStore over GLANCEvault, through the vault client: a braked call
 * stays off the wire, a limiter 429 arms the brake, and the per-app device cap
 * is a quota error that does not. The list is validated here, since the client
 * passes it through as is.
 */
export function vaultCapabilityStore(client: Pick<VaultClient, 'capabilitiesList' | 'capabilitiesPut'>, accountId: string): CapabilityStore {
  return {
    async readRecords(app) {
      return parseVaultCapabilityList(await client.capabilitiesList(app, accountId))
    },
    async writeRecord(app, deviceId, record) {
      await client.capabilitiesPut(app, deviceId, accountId, record)
    },
  }
}

function currentConn(): CapabilitiesConn | null {
  const v = getVaultConfig()
  return v && v.vaultUrl && v.vaultToken && v.accountId ? { vaultUrl: v.vaultUrl, vaultToken: v.vaultToken, accountId: v.accountId } : null
}

export interface AnnounceDeps {
  conn?: CapabilitiesConn | null
  client?: Pick<VaultClient, 'capabilitiesList' | 'capabilitiesPut'>
  loadKey?: () => Promise<CryptoKey | null>
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  now?: Date
}

// One warning per session: a server without the endpoint yet fails on every
// poll until it is updated.
let warned = false

export function resetAnnounceWarning(): void {
  warned = false
}

/** Before a vault poll. Never throws. */
export async function announceVault(deps: AnnounceDeps = {}): Promise<Receiver | null> {
  const conn = deps.conn !== undefined ? deps.conn : currentConn()
  if (!conn) return null
  const rootKey = await (deps.loadKey ?? loadIntentsRootKey)().catch(() => null)
  const store = rootKey
    ? vaultCapabilityStore(
        deps.client ?? createVaultClient({ vaultUrl: conn.vaultUrl, vaultToken: conn.vaultToken, fetchImpl: shellFetchImpl() }),
        conn.accountId,
      )
    : null
  const deriveKey: DeriveKey | undefined = rootKey ? (salt) => deriveEnvelopeKey(rootKey, salt) : undefined
  try {
    const receiver = await beginReceive({
      app: SOURCE_APP,
      transport: 'vault',
      store,
      storage: deps.storage ?? localStorage,
      ...(deriveKey ? { deriveKey } : {}),
      ...(deps.now ? { now: deps.now } : {}),
    })
    const a = receiver.announce
    if (a.status === 'failed' && !warned) {
      warned = true
      console.warn('[thingglance] intents capabilities: announce failed, retrying next poll:', a.error instanceof Error ? a.error.message : a.error)
    }
    return receiver
  } catch (err) {
    // No storage for the device id: announce nothing, and let the poll go on.
    console.warn('[thingglance] intents capabilities: not announced:', err instanceof Error ? err.message : err)
    return null
  }
}

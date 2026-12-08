import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ACCEPTED_FEATURES, deriveEnvelopeKey, openCapabilityRecord } from '@glance-apps/intents'
import { announceVault, resetAnnounceWarning, vaultCapabilityStore } from './capabilities'

function fakeStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

function fakeClient() {
  const puts: { app: string; deviceId: string; accountId: string; record: string }[] = []
  return {
    puts,
    capabilitiesList: vi.fn(async () => ({ records: [] as string[] })),
    capabilitiesPut: vi.fn(async (app: string, deviceId: string, accountId: string, record: string) => {
      puts.push({ app, deviceId, accountId, record })
      return { serverMtime: '2026-12-08T00:00:00Z' }
    }),
  }
}

const conn = { vaultUrl: 'https://vault.example', vaultToken: 'tok', accountId: 'home' }
const rootKey = () => crypto.subtle.importKey('raw', new Uint8Array(32).fill(3), 'HKDF', false, ['deriveKey'])

beforeEach(() => resetAnnounceWarning())
afterEach(() => vi.restoreAllMocks())

describe('announceVault', () => {
  it('writes a sealed record for app.thingglance that opens with the vault intents key', async () => {
    const client = fakeClient()
    const key = await rootKey()
    const receiver = await announceVault({ conn, client, loadKey: async () => key, storage: fakeStorage() })
    expect(receiver?.announce.status).toBe('written')
    expect(client.puts).toHaveLength(1)
    const put = client.puts[0]!
    expect(put.app).toBe('app.thingglance')
    expect(put.accountId).toBe('home')
    expect(put.record).not.toContain(ACCEPTED_FEATURES[0])
    const opened = await openCapabilityRecord(put.record, (salt) => deriveEnvelopeKey(key, salt))
    expect(opened).toMatchObject({ readable: true, device_id: put.deviceId, features: [...ACCEPTED_FEATURES] })
  })

  it('writes nothing without the key', async () => {
    const client = fakeClient()
    const receiver = await announceVault({ conn, client, loadKey: async () => null, storage: fakeStorage() })
    expect(receiver).not.toBeNull()
    expect(client.capabilitiesPut).not.toHaveBeenCalled()
  })

  it('does nothing without a vault connection', async () => {
    const client = fakeClient()
    expect(await announceVault({ conn: null, client, loadKey: rootKey, storage: fakeStorage() })).toBeNull()
    expect(client.capabilitiesPut).not.toHaveBeenCalled()
  })

  it('never throws, and warns once per session when the write fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const client = { ...fakeClient(), capabilitiesPut: vi.fn(async (): Promise<{ serverMtime: string }> => { throw new Error('404') }) }
    const key = await rootKey()
    const storage = fakeStorage()
    for (let i = 0; i < 3; i++) {
      const r = await announceVault({ conn, client, loadKey: async () => key, storage })
      expect(r?.announce.status).toBe('failed')
    }
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

describe('vaultCapabilityStore', () => {
  it('rejects a list that is not one', async () => {
    const store = vaultCapabilityStore({
      // What a server that is not one might answer.
      capabilitiesList: async () => ({ nope: true }) as unknown as { records: string[] },
      capabilitiesPut: async () => ({ serverMtime: '' }),
    }, 'home')
    await expect(store.readRecords('app.thingglance')).rejects.toThrow()
  })
})

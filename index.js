// SPDX-License-Identifier: LicenseRef-MITNC-1.1
// Rights-Reserved: TDM reserved under EU 2019/790 Art. 4(3), subject to LICENSE

/**
 * Host half of dsh-server-temperature.
 *
 * Samples Linux hwmon and ACPI thermal-zone readings, keeps a short rolling
 * history, and serves it to the browser through one authenticated same-origin
 * route. There is no dependency on the DSH internal packages: the Host plugin
 * only needs the WebServer service that every browser-facing profile provides.
 */

import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const HWMON_ROOT = '/sys/class/hwmon'
const THERMAL_ROOT = '/sys/class/thermal'
const FALLBACK_INTERVAL_MS = 2000
const FALLBACK_HISTORY = 150
const MIN_CELSIUS = -40
const MAX_CELSIUS = 150

/**
 * Sensor families in preference order. A matching family is treated as the
 * primary temperature: CPU package/core sensors first, then the ACPI board
 * zones used by most virtual machines and passively cooled servers, then the
 * hottest remaining sensor.
 */
const PRIMARY_PREFERENCE = [
  /package id 0/i,
  /coretemp/i,
  /k10temp/i,
  /zenpower/i,
  /x86_pkg_temp/i,
  /cpu_thermal/i,
  /soc_thermal/i,
  /acpitz/i,
  /acpi/i,
]

async function readText(path) {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return undefined
  }
}

function toCelsius(raw) {
  const value = Number(raw)
  if (!Number.isFinite(value)) return undefined
  // The kernel exposes hwmon/thermal values in millidegrees Celsius.
  const celsius = value / 1000
  if (celsius < MIN_CELSIUS || celsius > MAX_CELSIUS) return undefined
  return Math.round(celsius * 10) / 10
}

function putReading(groups, key, label, celsius) {
  let group = groups.get(key)
  if (group === undefined) {
    group = { id: key, label, values: [] }
    groups.set(key, group)
  }
  group.values.push(celsius)
}

function isDeviceDir(entry) {
  // /sys/class/hwmon/hwmonN and /sys/class/thermal/thermal_zoneN are symlinks
  // to their device directories, while nested attribute files are regular.
  return entry.isDirectory() || entry.isSymbolicLink()
}

function tempIndex(name) {
  const match = /^temp(\d+)_input$/.exec(name)
  return match === null ? undefined : Number(match[1])
}

/**
 * Read every sensor family currently exposed by the kernel.
 * @returns {Promise<Array<{id: string, label: string, temp: number, min: number, max: number, count: number}>>}
 */
export async function readGroups() {
  const groups = new Map()
  const hwmonNames = new Set()

  let hwmonEntries = []
  try {
    hwmonEntries = await readdir(HWMON_ROOT, { withFileTypes: true })
  } catch {
    // A kernel without hwmon still may expose thermal zones.
  }

  for (const entry of hwmonEntries.filter(isDeviceDir)) {
    const base = join(HWMON_ROOT, entry.name)
    const chip = (await readText(join(base, 'name')))?.trim() || entry.name
    const key = chip.toLowerCase()
    hwmonNames.add(key)
    let files = []
    try {
      files = await readdir(base, { withFileTypes: true })
    } catch {
      continue
    }
    for (const file of files) {
      if (!file.isFile()) continue
      const index = tempIndex(file.name)
      if (index === undefined) continue
      const celsius = toCelsius(await readText(join(base, file.name)))
      if (celsius !== undefined) putReading(groups, key, chip, celsius)
    }
  }

  let thermalEntries = []
  try {
    thermalEntries = await readdir(THERMAL_ROOT, { withFileTypes: true })
  } catch {
    // Only hwmon readings are available.
  }

  for (const entry of thermalEntries.filter(isDeviceDir)) {
    const base = join(THERMAL_ROOT, entry.name)
    const type = (await readText(join(base, 'type')))?.trim() || entry.name
    const key = type.toLowerCase()
    // hwmon mirrors the same ACPI zones. Keep one copy of each family.
    if (hwmonNames.has(key)) continue
    const celsius = toCelsius(await readText(join(base, 'temp')))
    if (celsius !== undefined) putReading(groups, key, type, celsius)
  }

  return [...groups.values()]
    .map(group => {
      const readings = group.values.filter(value => Number.isFinite(value))
      return {
        id: group.id,
        label: group.label,
        temp: Math.max(...readings),
        min: Math.min(...readings),
        max: Math.max(...readings),
        count: readings.length,
      }
    })
    .sort((a, b) => b.temp - a.temp || a.id.localeCompare(b.id))
}

function pickPrimary(groups) {
  for (const pattern of PRIMARY_PREFERENCE) {
    const matches = groups.filter(group => pattern.test(group.id) || pattern.test(group.label))
    if (matches.length > 0) {
      return matches.reduce((hot, group) => group.temp > hot.temp ? group : hot)
    }
  }
  return groups[0]
}

function publicSensor(group) {
  return {
    id: group.id,
    label: group.label,
    temp: group.temp,
    min: group.min,
    max: group.max,
    count: group.count,
  }
}

/**
 * Create the sampler owned by one plugin activation.
 *
 * @param {{ intervalMs?: number, historySize?: number }} [options]
 */
export function createSampler(options = {}) {
  const intervalMs = Number.isFinite(options.intervalMs) && options.intervalMs >= 500
    ? Math.floor(options.intervalMs)
    : FALLBACK_INTERVAL_MS
  const historySize = Number.isFinite(options.historySize) && options.historySize >= 10
    ? Math.floor(options.historySize)
    : FALLBACK_HISTORY

  const state = {
    groups: [],
    primaryId: undefined,
    history: [],
    at: undefined,
    error: undefined,
  }
  let timer
  let sampling
  let stopped = false

  async function sample() {
    if (sampling !== undefined) return sampling
    sampling = (async () => {
      try {
        const groups = await readGroups()
        const primary = pickPrimary(groups)
        const now = Date.now()
        if (primary !== undefined) {
          if (primary.id !== state.primaryId) {
            state.primaryId = primary.id
            state.history = []
          }
          state.history.push({ t: now, v: primary.temp })
          if (state.history.length > historySize) state.history.splice(0, state.history.length - historySize)
        }
        state.groups = groups
        state.at = now
        state.error = undefined
      } catch (error) {
        state.at = Date.now()
        state.error = error instanceof Error ? error.message : String(error)
      }
    })()
    try {
      return await sampling
    } finally {
      sampling = undefined
    }
  }

  /** Sample once now and every interval thereafter. */
  function start() {
    stopped = false
    const ready = sample()
    if (timer === undefined) {
      timer = setInterval(() => {
        if (!stopped) void sample()
      }, intervalMs)
      // The server already owns the process lifetime; this avoids keeping a
      // short test process alive solely because of the sampler.
      timer.unref?.()
    }
    return ready
  }

  function stop() {
    stopped = true
    if (timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  }

  function snapshot() {
    const primaryGroup = state.primaryId === undefined
      ? undefined
      : state.groups.find(group => group.id === state.primaryId)
    const primary = primaryGroup ?? pickPrimary(state.groups)
    const hottest = state.groups[0]
    return {
      ok: state.error === undefined,
      available: state.groups.length > 0,
      at: state.at ?? Date.now(),
      intervalMs,
      historySize,
      windowMin: Math.round((historySize * intervalMs / 60000) * 10) / 10,
      primary: primary === undefined ? null : publicSensor(primary),
      hottest: hottest === undefined ? null : publicSensor(hottest),
      sensors: state.groups.map(publicSensor),
      history: state.history.map(point => ({ t: point.t, v: point.v })),
      ...(state.error === undefined ? {} : { error: state.error }),
    }
  }

  return { sample, start, stop, snapshot }
}

const ROUTE_PATH = '/dsh-server-temperature/data'

/**
 * @param {{ webServer: { register(route: object): () => void } }} ctx
 */
export function apply(ctx) {
  const sampler = createSampler()
  let ready = Promise.resolve()

  ctx.effect(() => {
    ready = sampler.start()
    return () => { sampler.stop() }
  }, 'dsh-server-temperature: sampler')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PATH,
    auth: 'required',
    async handler(req, res) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' })
        res.end()
        return
      }
      await ready
      const body = JSON.stringify(sampler.snapshot())
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Length': Buffer.byteLength(body),
      })
      if (req.method === 'HEAD') res.end()
      else res.end(body)
    },
  }), 'dsh-server-temperature: route')
}

export const inject = ['webServer']

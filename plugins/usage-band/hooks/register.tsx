import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Dance, Limit, Reading } from '../types'

const reading = atom({ plugin: 'usage-band', key: 'reading' } as const, null)
const dance = atom({ plugin: 'usage-band', key: 'dance' } as const, { stage: 'off', tick: 0 })
// What the person has typed in the time zone picker's search box.
const zoneQuery = atom({ plugin: 'usage-band', key: 'zoneQuery' } as const, '')

const ZONE_COMMAND = 'usage-band-zone'
const ZONE_PANE = 'zone'
// A plugin's setting is `<plugin>.<field>` to `$.config.set`.
const ZONE_SETTING = 'usage-band.utcOffset'
const ZONE_ROWS_MAX = 12

const CELLS = 10
const FULL_COLUMNS = 98
const MEDIUM_COLUMNS = 64
// The dancer needs room past the full band; below this width it stays out.
const DANCER_COLUMNS = 112
// Tick lengths: fast while working, slow once the turn is over. The stages after a
// turn end on `after` timers, and the last one (sleep) has none, so a long-idle
// session redraws nothing.
const WORK_MS = 200
const CHEER_MS = 1000
const DOZE_MS = 2000
const CHEER_FOR_MS = 60_000
const DOZE_FOR_MS = 240_000

// Green below 60% used, yellow from 60%, red from 85%.
const colorFor = (percent: number) => (percent >= 85 ? 'red' : percent >= 60 ? 'yellow' : 'green')

const barFor = (percent: number) => {
  const filled = Math.max(0, Math.min(CELLS, Math.round((percent / 100) * CELLS)))
  return '▰'.repeat(filled) + '▱'.repeat(CELLS - filled)
}

// While a turn runs, the dancer's mood follows the fullest meter, and so does its
// tempo: a beat is one to three ticks, so it moves faster as a limit gets close.
// After the turn it is a dim, calmer figure. `ascii` swaps the few characters that
// East Asian terminals draw double width (♪ ♫ • °) for plain ones.
const dancerFor = (stage: Dance['stage'], worst: number, tick: number, ascii: boolean) => {
  const notes = ascii ? ['~', '*'] : ['♪', '♫']
  if (stage === 'sleep') return '(-_-) zZZ'
  if (stage === 'doze') return tick % 2 === 0 ? '(-_-) zZ' : '(-_-) Zz'
  if (stage === 'cheer') return `${notes[tick % 2]} (^o^)`
  if (worst >= 100) return '\\(x_x)/ !!'
  const [face, stride] =
    worst >= 85 ? [ascii ? '>O<' : '°O°', 1] : worst >= 60 ? [ascii ? 'o_o' : '•_•', 2] : ['^o^', 3]
  const beat = Math.floor(tick / Number(stride))
  const [left, right] = beat % 2 === 0 ? ['\\', '/'] : ['/', '\\']
  return `${notes[Math.floor((beat % 4) / 2)]} ${left}(${face})${right}`
}

// The dancer as the band draws it, or null when it is off. Colour marks work; the
// figure at rest is dim, so it never reads as an alert.
const dancerPart = async ($: any, Text: any, worst: number, isAscii: boolean) => {
  const beat = await read($, dance)
  if (beat.stage === 'off') return null
  const figure = dancerFor(beat.stage, worst, beat.tick, isAscii)

  return beat.stage === 'work' ? <Text color={colorFor(worst)}>{figure}</Text> : <Text dimColor>{figure}</Text>
}

// The timers of the stage in force. A callback that fires after its stage was
// replaced finds `gen` moved on and does nothing.
let gen = 0
let timers: { cancel: () => void }[] = []

const stopTimers = () => {
  for (const timer of timers) timer.cancel()
  timers = []
  gen += 1
}

const startBeat = ($: any, ms: number) => {
  const mine = gen
  timers.push(
    $.clock.every(ms, () => {
      if (mine === gen) void update($, dance, d => ({ ...d, tick: d.tick + 1 }))
    }),
  )
}

const startSleep = async ($: any) => {
  stopTimers()
  await update($, dance, () => ({ stage: 'sleep', tick: 0 }))
}

const startDoze = async ($: any) => {
  stopTimers()
  await update($, dance, () => ({ stage: 'doze', tick: 0 }))
  const mine = gen
  startBeat($, DOZE_MS)
  timers.push(
    $.clock.after(DOZE_FOR_MS, () => {
      if (mine === gen) void startSleep($)
    }),
  )
}

const startCheer = async ($: any) => {
  stopTimers()
  await update($, dance, () => ({ stage: 'cheer', tick: 0 }))
  const mine = gen
  startBeat($, CHEER_MS)
  timers.push(
    $.clock.after(CHEER_FOR_MS, () => {
      if (mine === gen) void startDoze($)
    }),
  )
}

// A session at rest: asleep when the dancer is always on, absent otherwise.
const startRest = async ($: any, isAlwaysOn: boolean) => {
  if (isAlwaysOn) return startSleep($)
  stopTimers()
  await update($, dance, () => ({ stage: 'off', tick: 0 }))
}

const startWork = async ($: any) => {
  stopTimers()
  await update($, dance, () => ({ stage: 'work', tick: 0 }))
  startBeat($, WORK_MS)
}

const tokensFor = (count: number) =>
  count >= 1_000_000 ? `${(count / 1_000_000).toFixed(1)}M` : `${Math.round(count / 1000)}k`

const pad = (n: number) => String(n).padStart(2, '0')

// Reads the `utcOffset` setting. A number is hours from UTC ("7", "-3.5") and never moves.
// Anything else is tried as a time zone name ("America/New_York"), which follows daylight
// saving. Returns a function that writes a time as HH:MM in that zone, or undefined to keep
// the machine's local time (empty, a number beyond 14 hours, or a name the runtime rejects).
const zoneClock = (setting: unknown): ((at: Date) => string) | undefined => {
  const text = String(setting ?? '').trim()
  if (text === '') return undefined
  const hours = Number(text)
  if (Number.isFinite(hours)) {
    if (Math.abs(hours) > 14) return undefined
    return (at) => {
      const shifted = new Date(at.getTime() + hours * 3_600_000)
      return `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`
    }
  }
  try {
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone: text, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    return (at) => clock.format(at)
  } catch {
    return undefined
  }
}

// `zone` undefined: the machine's local time (what a server set to UTC shows when you are elsewhere).
const clockFor = (iso: string | undefined, zone?: (at: Date) => string) => {
  if (iso === undefined) return undefined
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return undefined
  return zone === undefined ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : zone(at)
}

// Every time zone the runtime knows, each with the words a person might search it by: its
// name, its everyday name ("Pacific Standard Time") and its offset ("GMT+07:00"). Built once
// per load: about 450 zones take a few milliseconds.
type Zone = { name: string; long: string; haystack: string }
let knownZones: Zone[] | undefined

const zoneWord = (name: string, style: 'long' | 'longOffset') => {
  try {
    const parts = new Intl.DateTimeFormat('en', { timeZone: name, timeZoneName: style }).formatToParts(new Date())
    return parts.find(part => part.type === 'timeZoneName')?.value ?? ''
  } catch {
    return ''
  }
}

const allZones = (): Zone[] => {
  if (knownZones === undefined) {
    const names = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? []
    knownZones = names.map(name => {
      const long = zoneWord(name, 'long')
      const text = `${name} ${long} ${zoneWord(name, 'longOffset')}`
      return { name, long, haystack: text.toLowerCase() }
    })
  }

  return knownZones
}

// Every word typed must appear somewhere in a zone's words, in any order, and an underscore or
// slash reads as a space ("chi ho" finds Asia/Ho_Chi_Minh). A search ending in a slash ("Asia/")
// lists only that region. A zone whose city starts with the first word comes first.
const searchZones = (text: string): Zone[] => {
  const raw = text.trim().toLowerCase()
  const words = raw.replace(/[_/]/g, ' ').split(/\s+/).filter(Boolean)
  const [first] = words
  if (first === undefined) return []
  const isRegion = raw.endsWith('/')
  const city = (zone: Zone) => (zone.name.split('/').pop() ?? '').toLowerCase().replace(/_/g, ' ')

  return allZones()
    .filter(zone => (!isRegion || zone.name.toLowerCase().startsWith(raw)) && words.every(word => zone.haystack.includes(word)))
    .sort((a, b) => Number(city(b).startsWith(first)) - Number(city(a).startsWith(first)))
}

const regionsOf = () => {
  const names = allZones().filter(zone => zone.name.includes('/')).map(zone => zone.name.split('/')[0])

  return names.filter((name, i) => names.indexOf(name) === i)
}

// Writes the setting as if the person had typed it in /config, then closes the picker. A change
// the engine refuses (an organization's policy, say) keeps the picker open and says why.
const chooseZone = async ($: any, value: string) => {
  let refusal: string | undefined
  try {
    refusal = (await $.config.set({ key: ZONE_SETTING, value })).deny
  } catch (error) {
    refusal = error instanceof Error ? error.message : 'the setting could not be written'
  }
  if (refusal !== undefined) {
    $.ui.toast(`Could not change the time zone: ${refusal}`)
    return
  }
  $.ui.toast(value === '' ? 'Reset times now use the local time of this machine.' : `Reset times now show in ${value}.`)
  await $.ui.close({ id: ZONE_PANE })
}

const labelFor = (kind: string) =>
  kind === 'five_hour' ? '5h' : kind === 'seven_day' ? '7d' : kind === 'spend_limit' ? 'Spend' : kind.replace(/_/g, ' ')

const toReading = (usage: {
  context: { tokens?: number; window: number; percent?: number }
  rateLimits: Limit[]
  cost?: { usd: number }
}): Reading => ({
  context: { tokens: usage.context.tokens, window: usage.context.window, percent: usage.context.percent },
  limits: usage.rateLimits.map(({ kind, percentUsed, resetsAt }) => ({ kind, percentUsed, resetsAt })),
  costUsd: usage.cost?.usd,
})

export const register: Register = (on, options) => {
  const config = options as Record<string, unknown> | undefined
  // `dancer` is 'always' (default), 'working' or 'off'; a stored `false` reads as off.
  const mode = config?.dancer === 'off' || config?.dancer === false ? 'off' : config?.dancer === 'working' ? 'working' : 'always'
  const isAscii = config?.ascii === true
  // `utcOffset`: hours from UTC ("7", "-3.5") or a time zone name ("America/New_York"); empty or invalid keeps local time.
  const zone = zoneClock(config?.utcOffset)
  // Headless runs (`claude -p`, the SDK) have no prompt to dance above: no timers there.
  let isLive = false

  on('session.start', async ($, e, next) => {
    isLive = e.isInteractive
    stopTimers()
    // A resumed session has figures already; draw them before the first new reply.
    const usage = await $.session.usage()
    await update($, reading, () => toReading(usage))
    // Also runs again after a hot reload, which drops the timers but keeps the state.
    await startRest($, mode === 'always' && isLive)
    // The picker is a convenience: if the engine refuses the command, /config still works.
    await $.command
      .register({ name: ZONE_COMMAND, description: 'Search every time zone and pick the one the band shows reset times in' })
      .catch(() => undefined)

    return next(e)
  })

  // The band redraws only when a figure changes, which is once per reply. While a
  // turn runs, and for a few minutes after it, a timer advances the dancer's beat.
  on('turn.start', async ($, e, next) => {
    if (mode !== 'off' && isLive && (e as { agentId?: string }).agentId === undefined) await startWork($)

    return next(e)
  })

  // Also ends an interrupted or failed turn (`reason` is 'aborted' or 'error').
  on('turn.complete', async ($, e, next) => {
    if ((e as { agentId?: string }).agentId === undefined) {
      if (mode === 'always' && isLive) await startCheer($)
      else await startRest($, false)
    }

    return next(e)
  })

  // A /clear ends the session and starts none, so the timers must stop here.
  on('session.end', async ($, e, next) => {
    await startRest($, mode === 'always' && isLive)

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await update($, reading, () => toReading(e))

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, reading)

    if (current === null || e.props.hasSurvey) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    // Other mods share this band (fuse, skill-badge): keep what they drew and put this line above it (drawn last, it was lost while a turn ran).
    const below = await next(e)
    const stack = (own: any) => <Box flexDirection="column">{own}{below}</Box>
    const columns = e.props.bodyColumns
    const sep = <Text dimColor>{'  │  '}</Text>

    // One meter: label, ten-cell bar, percent used, and an optional note.
    const meter = (label: string, percent: number, note?: string) => {
      const color = colorFor(percent)
      return (
        <Text>
          <Text dimColor>{label} </Text>
          <Text color={color}>{barFor(percent)}</Text>
          <Text color={color} bold>{` ${Math.round(percent)}%`}</Text>
          {note === undefined ? '' : <Text dimColor>{`  ${note}`}</Text>}
        </Text>
      )
    }

    const percent = current.context.percent
    const isWide = columns >= FULL_COLUMNS
    const isMedium = columns >= MEDIUM_COLUMNS

    // Before the first reply there is nothing to measure yet.
    if (percent === undefined) {
      const waiting = <Text dimColor>{`Context ${barFor(0)} —  waiting for first reply`}</Text>
      const figure = isMedium ? await dancerPart($, Text, 0, isAscii) : null

      return stack(<Box>{figure === null ? [waiting] : [waiting, sep, figure]}</Box>)
    }

    const five = current.limits.find(l => l.kind === 'five_hour')

    // Very narrow: one short phrase, coloured by the fuller of the two figures.
    if (!isMedium) {
      const worst = Math.max(percent, five?.percentUsed ?? 0)
      const text = `ctx ${Math.round(percent)}%` + (five ? ` · 5h ${Math.round(five.percentUsed)}%` : '')
      return stack(
        <Box>
          <Text color={colorFor(worst)}>{text}</Text>
        </Box>,
      )
    }

    const tokens =
      isWide && current.context.tokens !== undefined
        ? `${tokensFor(current.context.tokens)}/${tokensFor(current.context.window)}`
        : undefined

    const parts = [meter('Context', percent, tokens)]

    for (const limit of current.limits) {
      const resets = clockFor(limit.resetsAt, zone)
      const isOver = limit.percentUsed >= 100
      const note = isOver
        ? resets === undefined ? 'limit reached' : `limit reached, resets ${resets}`
        : limit.kind === 'five_hour' && resets !== undefined ? `resets ${resets}` : undefined
      parts.push(meter(labelFor(limit.kind), limit.percentUsed, note))
    }

    if (isWide && current.costUsd !== undefined) {
      // The Belly sign ฿, as in One Piece; the amount is still the session's cost in US dollars.
      parts.push(<Text dimColor>{`${isAscii ? 'B' : '฿'}${current.costUsd.toFixed(2)}`}</Text>)
    }

    // Read the dance only where it is drawn, so a narrow band is not redrawn by every tick.
    if (columns >= DANCER_COLUMNS) {
      const worst = Math.max(percent, ...current.limits.map(l => l.percentUsed))
      const figure = await dancerPart($, Text, worst, isAscii)
      if (figure !== null) parts.push(figure)
    }

    return stack(
      <Box>
        {parts.flatMap((part, i) => (i === 0 ? [part] : [sep, part]))}
      </Box>,
    )
  })

  // `/usage-band-zone tokyo` opens the picker with "tokyo" already in the search box.
  on('command.run', { command: ZONE_COMMAND }, async ($, e) => {
    await update($, zoneQuery, () => e.args.trim())
    const { isPlaced } = await $.ui.open({ id: ZONE_PANE, title: 'Time zone', focus: true, closeOnEscape: true })

    return {
      text: isPlaced
        ? 'Time zone picker opened: type to search, Enter picks the first match.'
        : 'The picker needs a screen that can draw it. Set the time zone in /config instead.',
    }
  }).catch(($, e, next) =>
    next.called ? next(e) : { text: 'Could not open the time zone picker. Set the time zone in /config instead.' },
  )

  on('ui.render', { component: 'Pane', requestId: ZONE_PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const query = await read($, zoneQuery)
    const matches = searchZones(query)
    const room = Math.max(3, Math.min(ZONE_ROWS_MAX, (e.viewport?.rows ?? 24) - 10))
    const current = String(config?.utcOffset ?? '').trim()
    const now = new Date()

    return (
      <Box flexDirection="column">
        <Text>{`Now: ${current === '' ? 'machine local time' : current}`}</Text>
        <Input
          key="search"
          label="Search "
          placeholder="a city, region or name: tokyo, new york, pacific"
          value={query}
          autoFocus
          submitLabel="pick first"
          onInput={text => update($, zoneQuery, () => text)}
          onSubmit={text => {
            const first = searchZones(text)[0]
            if (first !== undefined) void chooseZone($, first.name)
          }}
        />
        {query.trim() === '' && (
          <Box flexDirection="column">
            <Text dimColor>Type a city, region or name, or start from a region:</Text>
            <Box flexWrap="wrap">
              {regionsOf().map(region => (
                <Button key={`region-${region}`} onPress={() => update($, zoneQuery, () => `${region}/`)}>
                  {region}
                </Button>
              ))}
            </Box>
          </Box>
        )}
        {query.trim() !== '' && matches.length === 0 && <Text dimColor>{`No time zone matches "${query.trim()}".`}</Text>}
        {matches.slice(0, room).map(zone => (
          // One plain `label`: a Button with a string and a Text child needs a newer Claude Code
          // than the 2.1.287 this mod supports.
          <Button
            key={zone.name}
            plain
            label={`${zone.name}  ${zoneClock(zone.name)?.(now) ?? ''}  ${zone.long}`}
            onPress={() => chooseZone($, zone.name)}
          />
        ))}
        {matches.length > room && <Text dimColor>{`${matches.length - room} more: keep typing to narrow it down.`}</Text>}
        <Button key="local" plain onPress={() => chooseZone($, '')}>
          Use the local time of this machine
        </Button>
      </Box>
    )
  })
}

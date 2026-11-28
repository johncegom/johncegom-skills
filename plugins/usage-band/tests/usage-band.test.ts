import { describe, expect, mock, test } from "claude-code/testing";

type Limit = { kind: string; percentUsed: number; resetsAt?: string };

const usage = (percent: number | undefined, limits: Limit[] = [], usd?: number) => ({
  startedAt: 0,
  context: { tokens: percent === undefined ? undefined : percent * 2000, window: 200_000, percent },
  rateLimits: limits,
  cost: usd === undefined ? undefined : { usd },
});

// Starts the mod, mounts the band at `columns` wide, and returns the drawing.
async function mountBand($: any, on: any, columns: number, first = usage(undefined), isInteractive = true) {
  on("command.register", (_: any, e: any) => ({ value: { command: e.name } }));
  on("session.start", ($: any, e: any) => ({ cwd: e.cwd }));
  on("session.usage", () => ({ value: first }));
  on("session.measure", ($: any, e: any) => ({ changed: e.changed }));
  // What another mod (fuse, skill-badge) drew in the same band; the band must keep it.
  on("ui.render", () => ({ type: "Text", props: {}, children: ["BELOW-MOD"] }) as any);
  await $.session.start({ surface: "terminal", isInteractive, cwd: "/work" } as any);
  return $.ui.mount({
    plugin: "usage-band",
    surface: "terminal",
    component: "AbovePrompt",
    props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: columns },
  } as any);
}

const measure = ($: any, u: ReturnType<typeof usage>) =>
  $.session.measure({
    context: u.context,
    rateLimits: u.rateLimits,
    cost: u.cost,
    changed: ["context", "rateLimits", "cost"],
  } as any);

describe("usage-band", () => {
  test("waits for the first reply when nothing is measured yet", async ($, on) => {
    const ui = await mountBand($, on, 120);
    expect(await ui.find({ type: "Text", text: /waiting for first reply/ })).toBeDefined();
    await ui.unmount();
  });

  test("keeps what another mod drew in the band and adds its own line", async ($, on) => {
    const ui = await mountBand($, on, 120);
    expect(await ui.find({ type: "Text", text: /BELOW-MOD/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /waiting for first reply/ })).toBeDefined();
    await ui.unmount();
  });

  test("shows context, both limits, and cost when wide", async ($, on) => {
    const ui = await mountBand($, on, 120);
    await measure(
      $,
      usage(62, [
        { kind: "five_hour", percentUsed: 23, resetsAt: "2026-10-03T15:40:00" },
        { kind: "seven_day", percentUsed: 9 },
      ], 1.42),
    );
    expect(await ui.find({ type: "Text", text: /62%/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /124k\/200k/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /23%/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /resets 15:40/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /9%/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /฿1\.42/ })).toBeDefined();
    await ui.unmount();
  });

  test("colours follow the thresholds: green, yellow from 60, red from 85", async ($, on) => {
    const ui = await mountBand($, on, 120);
    await measure($, usage(30));
    expect(await ui.find({ type: "Text", color: "green", text: /30%/ })).toBeDefined();
    await measure($, usage(60));
    expect(await ui.find({ type: "Text", color: "yellow", text: /60%/ })).toBeDefined();
    await measure($, usage(85));
    expect(await ui.find({ type: "Text", color: "red", text: /85%/ })).toBeDefined();
    await ui.unmount();
  });

  test("a chosen zone shows reset times in its own time", { options: { utcOffset: "Asia/Bangkok" } }, async ($, on) => {
    const ui = await mountBand($, on, 120);
    await measure($, usage(10, [{ kind: "five_hour", percentUsed: 23, resetsAt: "2026-10-03T08:40:00Z" }]));
    expect(await ui.find({ type: "Text", text: /resets 15:40/ })).toBeDefined();
    await ui.unmount();
  });

  // The `utcOffset` setting is a pick-list: `local` (this machine's clock) or one of the zone
  // names in the manifest. A zone name follows daylight saving. A stored value that is not in
  // the list counts as unset, which reads as `local`.
  const resetAt = async ($: any, on: any, iso: string) => {
    const ui = await mountBand($, on, 120);
    await measure($, usage(10, [{ kind: "five_hour", percentUsed: 23, resetsAt: iso }]));
    return ui;
  };
  // What the runtime's own clock shows for `iso`, the same way the band reads it. The test
  // runtime always runs in UTC, whatever the shell's TZ says, so the "keeps local time" tests
  // below compare against UTC and cannot tell local time from UTC.
  const localClock = (iso: string) => {
    const at = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
  };

  test("a zone name follows daylight saving: New York in winter", { options: { utcOffset: "America/New_York" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-01-15T15:00:00Z");
    expect(await ui.find({ type: "Text", text: /resets 10:00/ })).toBeDefined();
    await ui.unmount();
  });

  test("a zone name follows daylight saving: New York in summer", { options: { utcOffset: "America/New_York" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-07-15T15:00:00Z");
    expect(await ui.find({ type: "Text", text: /resets 11:00/ })).toBeDefined();
    await ui.unmount();
  });

  test("the minute before clocks spring forward is still winter time", { options: { utcOffset: "America/New_York" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-03-08T06:59:00Z");
    expect(await ui.find({ type: "Text", text: /resets 01:59/ })).toBeDefined();
    await ui.unmount();
  });

  test("the minute clocks spring forward is already summer time", { options: { utcOffset: "America/New_York" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-03-08T07:00:00Z");
    expect(await ui.find({ type: "Text", text: /resets 03:00/ })).toBeDefined();
    await ui.unmount();
  });

  test("a southern zone follows its own daylight saving: Sydney in January", { options: { utcOffset: "Australia/Sydney" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-01-15T15:00:00Z");
    expect(await ui.find({ type: "Text", text: /resets 02:00/ })).toBeDefined();
    await ui.unmount();
  });

  test("midnight reads 00:30, not 24:30: London in summer", { options: { utcOffset: "Europe/London" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-07-15T23:30:00Z");
    expect(await ui.find({ type: "Text", text: /resets 00:30/ })).toBeDefined();
    await ui.unmount();
  });

  test("a half-hour zone keeps its minutes: Kolkata", { options: { utcOffset: "Asia/Kolkata" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-01-15T15:00:00Z");
    expect(await ui.find({ type: "Text", text: /resets 20:30/ })).toBeDefined();
    await ui.unmount();
  });

  test("local means this machine's clock", { options: { utcOffset: "local" } }, async ($, on) => {
    const iso = "2026-10-03T08:40:00Z";
    const ui = await resetAt($, on, iso);
    expect(await ui.find({ type: "Text", text: new RegExp(`resets ${localClock(iso)}`) })).toBeDefined();
    await ui.unmount();
  });

  test("with nothing stored the default is local", async ($, on) => {
    const iso = "2026-10-03T08:40:00Z";
    const ui = await resetAt($, on, iso);
    expect(await ui.find({ type: "Text", text: new RegExp(`resets ${localClock(iso)}`) })).toBeDefined();
    await ui.unmount();
  });

  // Etc zones are written with the sign flipped: Etc/GMT-7 is seven hours AHEAD of UTC, all year.
  test("a fixed-offset zone from the list never moves: Etc/GMT-7 in winter", { options: { utcOffset: "Etc/GMT-7" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-01-15T08:40:00Z");
    expect(await ui.find({ type: "Text", text: /resets 15:40/ })).toBeDefined();
    await ui.unmount();
  });

  test("a fixed-offset zone from the list never moves: Etc/GMT-7 in summer", { options: { utcOffset: "Etc/GMT-7" } }, async ($, on) => {
    const ui = await resetAt($, on, "2026-07-15T08:40:00Z");
    expect(await ui.find({ type: "Text", text: /resets 15:40/ })).toBeDefined();
    await ui.unmount();
  });

  test("a value outside the list is unset, so local time is kept", { options: { utcOffset: "Not/AZone" } }, async ($, on) => {
    const iso = "2026-10-03T08:40:00Z";
    const ui = await resetAt($, on, iso);
    expect(await ui.find({ type: "Text", text: new RegExp(`resets ${localClock(iso)}`) })).toBeDefined();
    await ui.unmount();
  });

  test("the cost wears the Belly sign, or B with the ascii option", { options: { ascii: true } }, async ($, on) => {
    const ui = await mountBand($, on, 120);
    await measure($, usage(40, [], 2.99));
    expect(await ui.find({ type: "Text", text: /B2\.99/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /฿/ })).toBeUndefined();
    await ui.unmount();
  });

  test("off a subscription it shows context and cost only", async ($, on) => {
    const ui = await mountBand($, on, 120);
    await measure($, usage(40, [], 0.5));
    expect(await ui.find({ type: "Text", text: /40%/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /฿0\.50/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /5h/ })).toBeUndefined();
    await ui.unmount();
  });

  test("an exceeded limit says so", async ($, on) => {
    const ui = await mountBand($, on, 120);
    await measure($, usage(10, [{ kind: "five_hour", percentUsed: 100, resetsAt: "2026-10-03T15:40:00" }]));
    expect(await ui.find({ type: "Text", text: /limit reached, resets 15:40/ })).toBeDefined();
    await ui.unmount();
  });

  test("a medium width drops tokens and cost, a narrow one shortens to a phrase", async ($, on) => {
    const medium = await mountBand($, on, 80);
    await measure($, usage(62, [{ kind: "five_hour", percentUsed: 23 }], 1.42));
    expect(await medium.find({ type: "Text", text: /124k/ })).toBeUndefined();
    expect(await medium.find({ type: "Text", text: /฿1\.42/ })).toBeUndefined();
    expect(await medium.find({ type: "Text", text: /62%/ })).toBeDefined();
    await medium.unmount();

    const narrow = await $.ui.mount({
      plugin: "usage-band",
      surface: "terminal",
      component: "AbovePrompt",
      props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 50 },
    } as any);
    expect(await narrow.find({ type: "Text", text: /ctx 62% · 5h 23%/ })).toBeDefined();
    await narrow.unmount();
  });
});

describe("usage-band dancer", () => {
  const startTurn = ($: any, id = "t1") => $.turn.start({ text: "go", turnId: id } as any);
  const endTurn = ($: any, id = "t1") =>
    $.turn.complete({ answer: "", durationMs: 1, isAborted: false, turnId: id, reason: "answer" } as any);
  const text = (pattern: RegExp, extra: object = {}) => ({ type: "Text", text: pattern, ...extra });

  // The band at `columns` wide, a fake clock, and the turn hooks the engine would answer.
  async function mountDancing($: any, on: any, columns: number, percent: number, isInteractive = true) {
    const clock = mock.clock(on, { now: 1_000_000 });
    on("turn.start", (_$: any, e: any) => ({ turnId: e.turnId }));
    on("turn.complete", () => ({ text: "" }) as any);
    on("session.end", (_$: any, e: any) => ({ sessionId: e.sessionId }) as any);
    const ui = await mountBand($, on, columns, usage(undefined), isInteractive);
    await measure($, usage(percent));
    return { ui, clock };
  }

  test("a new session starts asleep", async ($, on) => {
    const { ui } = await mountDancing($, on, 120, 30);
    expect(await ui.find(text(/\(-_-\) zZZ/, { dimColor: true }))).toBeDefined();
    await ui.unmount();
  });

  test("shows before the first reply, asleep, then dances through the first turn", async ($, on) => {
    const clock = mock.clock(on, { now: 1_000_000 });
    on("turn.start", (_$: any, e: any) => ({ turnId: e.turnId }));
    on("turn.complete", () => ({ text: "" }) as any);
    const ui = await mountBand($, on, 80); // nothing measured yet
    expect(await ui.find(text(/waiting for first reply/))).toBeDefined();
    expect(await ui.find(text(/\(-_-\) zZZ/, { dimColor: true }))).toBeDefined();
    await startTurn($);
    await clock.advance(200);
    expect(await ui.find(text(/waiting for first reply/))).toBeDefined();
    expect(await ui.find(text(/\(\^o\^\)/, { color: "green" }))).toBeDefined();
    expect(await ui.find(text(/zZZ/))).toBeUndefined();
    await endTurn($);
    await ui.unmount();
  });

  test("dances while a turn runs, in the colour of the fullest meter", async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 70);
    await startTurn($);
    await clock.advance(200);
    expect(await ui.find(text(/\(•_•\)/, { color: "yellow" }))).toBeDefined();
    expect(await ui.find(text(/zZZ/))).toBeUndefined();
    await measure($, usage(90));
    expect(await ui.find(text(/\(°O°\)/, { color: "red" }))).toBeDefined();
    await measure($, usage(10, [{ kind: "five_hour", percentUsed: 100 }]));
    expect(await ui.find(text(/\(x_x\)/))).toBeDefined();
    await endTurn($);
    await ui.unmount();
  });

  test("moves between redraws while the turn runs", async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 30);
    await startTurn($);
    await clock.advance(200);
    expect(await ui.find(text(/\\\(\^o\^\)\//))).toBeDefined();
    await clock.advance(600); // calm: a beat is three ticks
    expect(await ui.find(text(/\/\(\^o\^\)\\/))).toBeDefined();
    await endTurn($);
    await ui.unmount();
  });

  test("after a turn it hums for a minute, dozes for four, then sleeps", async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 30);
    await startTurn($);
    await endTurn($);
    expect(await ui.find(text(/[♪♫] \(\^o\^\)/, { dimColor: true }))).toBeDefined();
    await clock.advance(1000);
    expect(await ui.find(text(/[♪♫] \(\^o\^\)/))).toBeDefined();
    await clock.advance(59_000);
    expect(await ui.find(text(/\(-_-\) [zZ]{2}$/))).toBeDefined();
    expect(await ui.find(text(/\(\^o\^\)/))).toBeUndefined();
    await clock.advance(240_000);
    expect(await ui.find(text(/\(-_-\) zZZ/))).toBeDefined();
    await ui.unmount();
  });

  test("a new turn cancels the winding down", async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 30);
    await startTurn($);
    await endTurn($);
    await clock.advance(30_000);
    await startTurn($, "t2");
    await clock.advance(100_000); // past the point where the old timers would have dozed
    expect(await ui.find(text(/\(-_-\)/))).toBeUndefined();
    expect(await ui.find(text(/\(\^o\^\)/))).toBeDefined();
    await endTurn($, "t2");
    await ui.unmount();
  });

  test("a /clear stops the timers and puts the dancer to sleep", async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 30);
    await startTurn($);
    await $.session.end({ reason: "clear", sessionId: "s1" } as any);
    await clock.advance(10_000);
    expect(await ui.find(text(/\(-_-\) zZZ/))).toBeDefined();
    expect(await ui.find(text(/\(\^o\^\)/))).toBeUndefined();
    await ui.unmount();
  });

  test("working mode dances only during a turn", { options: { dancer: "working" } }, async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 30);
    expect(await ui.find(text(/zZZ/))).toBeUndefined();
    await startTurn($);
    await clock.advance(200);
    expect(await ui.find(text(/\(\^o\^\)/))).toBeDefined();
    await endTurn($);
    expect(await ui.find(text(/\(\^o\^\)|zZ/))).toBeUndefined();
    await ui.unmount();
  });

  test("off draws no dancer", { options: { dancer: "off" } }, async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 30);
    await startTurn($);
    await clock.advance(400);
    expect(await ui.find(text(/\(\^o\^\)|zZ/))).toBeUndefined();
    await endTurn($);
    await ui.unmount();
  });

  test("a headless run starts no dancer", async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 30, false);
    await startTurn($);
    await clock.advance(400);
    expect(await ui.find(text(/\(\^o\^\)|zZ/))).toBeUndefined();
    await endTurn($);
    await ui.unmount();
  });

  test("ascii swaps the symbols", { options: { ascii: true } }, async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 120, 70);
    await startTurn($);
    await clock.advance(200);
    expect(await ui.find(text(/\(o_o\)/))).toBeDefined();
    expect(await ui.find(text(/[•°♪♫]/))).toBeUndefined();
    await endTurn($);
    await ui.unmount();
  });

  test("stays out of a band narrower than 112 columns", async ($, on) => {
    const { ui, clock } = await mountDancing($, on, 100, 30);
    await startTurn($);
    await clock.advance(400);
    expect(await ui.find(text(/\(\^o\^\)|zZ/))).toBeUndefined();
    await endTurn($);
    await ui.unmount();
  });
});

// The time zone picker: `/usage-band-zone` opens a pane with a search box. Typing narrows
// every zone the runtime knows; pressing a result writes the `utcOffset` setting.
describe("usage-band time zone picker", () => {
  const ZONE_PANE = {
    plugin: "usage-band",
    component: "Pane",
    requestId: "zone",
    props: {
      title: "Time zone",
      isFocused: true,
      bodyColumns: 70,
      placement: "dock",
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
    },
  } as const;

  // What the engine would do beneath the mod, recorded so a test can read it back.
  const engine = (on: any, deny?: string, isOpenBroken = false) => {
    const seen = {
      registered: [] as string[],
      opened: [] as string[],
      closed: [] as string[],
      toasts: [] as string[],
      set: [] as { key: string; value: unknown }[],
    };
    on("command.register", (_: any, e: any) => {
      seen.registered.push(e.name);
      return { value: { command: e.name } };
    });
    on("ui.open", (_: any, e: any) => {
      if (isOpenBroken) throw new Error("no screen to draw on");
      seen.opened.push(e.id);
      return { value: { isPlaced: true } };
    });
    on("ui.close", (_: any, e: any) => {
      seen.closed.push(e.id);
      return { value: undefined };
    });
    on("ui.toast", (_: any, e: any) => {
      seen.toasts.push(e.text);
      return { value: undefined };
    });
    on("config.set", (_: any, e: any) => {
      seen.set.push({ key: e.key, value: e.value });
      return deny === undefined ? { value: e.value } : { deny };
    });
    on("session.start", (_: any, e: any) => ({ cwd: e.cwd }));
    on("session.usage", () => ({ value: usage(undefined) }));
    return seen;
  };

  const start = ($: any) => $.session.start({ surface: "terminal", isInteractive: true, cwd: "/work" } as any);
  const mountZone = ($: any, surface: "terminal" | "desktop" | "vscode" = "terminal") =>
    $.ui.mount({ ...ZONE_PANE, surface } as any);
  const type = (ui: any, text: string) => ui.input({ key: "search", text, kind: "change" });
  const zonesShown = async (ui: any) =>
    (await ui.findAll({ type: "Button" })).map((b: any) => b.key).filter((k: string) => k && !k.startsWith("region-") && k !== "local");

  test("when the pane cannot open, the command points to /config instead of failing silently", async ($, on) => {
    engine(on, undefined, true);
    await start($);
    const ran = await $.command.run({ command: "usage-band-zone", args: "" } as any);
    expect(ran.text).toMatch(/\/config/);
  });

  test("the zone command is registered at session start", async ($, on) => {
    const seen = engine(on);
    await start($);
    expect(seen.registered).toContain("usage-band-zone");
  });

  test("the command opens the pane, and what was typed after it fills the search", async ($, on) => {
    const seen = engine(on);
    await start($);
    await $.command.run({ command: "usage-band-zone", args: "tokyo" } as any);
    expect(seen.opened).toContain("zone");
    const ui = await mountZone($);
    expect(await zonesShown(ui)).toContain("Asia/Tokyo");
    await ui.unmount();
  });

  test("an empty search offers regions to start from, not every zone", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    expect(await ui.find({ type: "Button", key: "region-Asia" })).toBeDefined();
    expect(await ui.find({ type: "Button", key: "region-Europe" })).toBeDefined();
    expect(await zonesShown(ui)).toEqual([]);
    await ui.unmount();
  });

  test("typing narrows the list", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "tokyo");
    const shown = await zonesShown(ui);
    expect(shown).toContain("Asia/Tokyo");
    expect(shown).not.toContain("Europe/Paris");
    await ui.unmount();
  });

  test("words match in any order, and an underscore reads as a space", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "chi ho");
    expect(await zonesShown(ui)).toContain("Asia/Ho_Chi_Minh");
    await ui.unmount();
  });

  test("a zone is found by its everyday name too", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "pacific standard");
    expect(await zonesShown(ui)).toContain("America/Los_Angeles");
    await type(ui, "indochina");
    expect(await zonesShown(ui)).toContain("Asia/Ho_Chi_Minh");
    await ui.unmount();
  });

  test("a UTC offset finds the zones that sit on it", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "+07:00");
    const shown = await zonesShown(ui);
    expect(shown).toContain("Asia/Ho_Chi_Minh");
    expect(shown).toContain("Asia/Bangkok");
    expect(shown).not.toContain("America/New_York");
    await ui.unmount();
  });

  test("UTC and the fixed Etc zones can be picked too", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "utc");
    expect(await zonesShown(ui)).toContain("UTC");
    await type(ui, "etc gmt-7");
    expect(await zonesShown(ui)).toContain("Etc/GMT-7");
    await ui.unmount();
  });

  test("a city that starts with the typed word comes first", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "new");
    expect((await zonesShown(ui))[0]).toBe("America/New_York");
    await ui.unmount();
  });

  test("every word typed has to match: Asia Tokyo finds Tokyo and not Seoul", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "asia tokyo");
    const shown = await zonesShown(ui);
    expect(shown).toContain("Asia/Tokyo");
    expect(shown).not.toContain("Asia/Seoul");
    await ui.unmount();
  });

  test("a city that starts with the typed letters beats a name that only contains them", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "ho");
    const first = (await zonesShown(ui))[0];
    // Alphabetically Africa/Windhoek would lead; Hong Kong, Ho Chi Minh and Honolulu start with "ho".
    expect((first.split("/").pop() ?? "").toLowerCase().startsWith("ho")).toBe(true);
    await ui.unmount();
  });

  test("a region lists only that region, though other zones are named after it", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    // "Pacific Standard Time" is the everyday name of Los Angeles, which is not in Pacific/.
    await ui.press({ key: "region-Pacific" });
    const shown = await zonesShown(ui);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((z: string) => z.startsWith("Pacific/"))).toBe(true);
    await ui.unmount();
  });

  test("the first press of a region leaves the search box showing the region", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await ui.press({ key: "region-Europe" });
    expect((await ui.find({ type: "Input", key: "search" }))?.props.value).toBe("Europe/");
    await ui.unmount();
  });

  test("each result shows the time it is there now and the zone's everyday name", async ($, on) => {
    engine(on);
    // Tokyo is UTC+9 all year. The minute may tick over while the row draws, so accept both sides.
    const tokyoNow = () => {
      const at = new Date(Date.now() + 9 * 3_600_000);
      return `${String(at.getUTCHours()).padStart(2, "0")}:${String(at.getUTCMinutes()).padStart(2, "0")}`;
    };
    const before = tokyoNow();
    const ui = await mountZone($);
    await type(ui, "tokyo");
    const after = tokyoNow();
    // The words are the Button's own `label`, a plain string, which every Claude Code the mod
    // supports draws (a Button with a string and a Text child needs a newer one).
    const row = await ui.find({ type: "Button", key: "Asia/Tokyo" });
    expect(String(row?.props.label)).toMatch(new RegExp(`^Asia/Tokyo {2}(${before}|${after}) {2}Japan Standard Time$`));
    await ui.unmount();
  });

  test("every result button is a plain labelled string, so the oldest supported Claude Code can draw it", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "a");
    const results = (await ui.findAll({ type: "Button" })).filter((b: any) => b.key && b.key.includes("/"));
    expect(results.length).toBeGreaterThan(0);
    for (const button of results) {
      expect(typeof button.props.label).toBe("string");
      expect(button.children.every((child: unknown) => typeof child === "string")).toBe(true);
    }
    await ui.unmount();
  });

  test("a long result is cut to what fits and says how many are left", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "a");
    const shown = await zonesShown(ui);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThanOrEqual(12);
    expect(await ui.find({ type: "Text", text: /\d+ more/ })).toBeDefined();
    await ui.unmount();
  });

  test("a search with no match says so", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await type(ui, "qqqqq");
    expect(await ui.find({ type: "Text", text: /No time zone matches/ })).toBeDefined();
    expect(await zonesShown(ui)).toEqual([]);
    await ui.unmount();
  });

  test("pressing a region starts the search there", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    await ui.press({ key: "region-Asia" });
    const shown = await zonesShown(ui);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((z: string) => z.startsWith("Asia/"))).toBe(true);
    await ui.unmount();
  });

  test("pressing a zone writes the setting, closes the pane and says so", async ($, on) => {
    const seen = engine(on);
    const ui = await mountZone($);
    await type(ui, "tokyo");
    await ui.press({ key: "Asia/Tokyo" });
    expect(seen.set).toEqual([{ key: "usage-band.utcOffset", value: "Asia/Tokyo" }]);
    expect(seen.closed).toContain("zone");
    expect(seen.toasts.some(t => t.includes("Asia/Tokyo"))).toBe(true);
    await ui.unmount();
  });

  test("Enter in the search box picks the first match", async ($, on) => {
    const seen = engine(on);
    const ui = await mountZone($);
    await ui.input({ key: "search", text: "tokyo" });
    expect(seen.set).toEqual([{ key: "usage-band.utcOffset", value: "Asia/Tokyo" }]);
    await ui.unmount();
  });

  test("Enter with no match changes nothing", async ($, on) => {
    const seen = engine(on);
    const ui = await mountZone($);
    await ui.input({ key: "search", text: "qqqqq" });
    expect(seen.set).toEqual([]);
    expect(seen.closed).toEqual([]);
    await ui.unmount();
  });

  test("a button sets the setting back to local, the list's word for this machine's clock", async ($, on) => {
    const seen = engine(on);
    const ui = await mountZone($);
    await ui.press({ key: "local" });
    expect(seen.set).toEqual([{ key: "usage-band.utcOffset", value: "local" }]);
    expect(seen.toasts.some(t => /local time/.test(t))).toBe(true);
    expect(seen.closed).toContain("zone");
    await ui.unmount();
  });

  test("the pane says which zone is in use now", async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    expect(await ui.find({ type: "Text", text: /Now: machine local time/ })).toBeDefined();
    await ui.unmount();
  });

  test("the pane names the zone already chosen", { options: { utcOffset: "Asia/Tokyo" } }, async ($, on) => {
    engine(on);
    const ui = await mountZone($);
    expect(await ui.find({ type: "Text", text: /Now: Asia\/Tokyo/ })).toBeDefined();
    await ui.unmount();
  });

  test("a change the engine refuses keeps the pane open and shows why", async ($, on) => {
    const seen = engine(on, "set by your organization");
    const ui = await mountZone($);
    await type(ui, "tokyo");
    await ui.press({ key: "Asia/Tokyo" });
    expect(seen.closed).toEqual([]);
    expect(seen.toasts.some(t => t.includes("set by your organization"))).toBe(true);
    await ui.unmount();
  });

  test("the picker draws on the terminal, desktop and VS Code", async ($, on) => {
    engine(on);
    for (const surface of ["terminal", "desktop", "vscode"] as const) {
      const ui = await mountZone($, surface);
      await type(ui, "tokyo");
      expect(await zonesShown(ui)).toContain("Asia/Tokyo");
      await ui.unmount();
    }
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";

import { selectLongestAvailable, tieBreak } from "../src/engine/select.ts";
import { simulate } from "../src/engine/simulate.ts";
import { LAB_SEED, type FinalState } from "../src/engine/types.ts";
import { SCENARIOS } from "../src/scenarios/index.ts";

const EXPECTED_LOG: Record<string, readonly string[]> = {
  "basic-route": [
    "Tick 5 · route · River Finch (normal) went to Ada Lin, the longest-available agent in Harbor Billing. Ada Lin has been ready since tick 0. Ben Ortiz has been ready since tick 3.",
    "Tick 9 · complete · River Finch finished. Ada Lin entered wrap-up.",
    "Tick 11 · ready · Ada Lin finished wrap-up and is ready.",
  ],
  "queue-overflow": [
    "Tick 0 · enqueue · Wren Patel (normal) entered Cedar Orders. No ready agent in that skill group.",
    "Tick 3 · overflow · Wren Patel waited 3 ticks on Cedar Orders and moved to the Help desk queue.",
    "Tick 3 · route · Wren Patel (normal) went to Dee Okonkwo, the longest-available agent in Help desk. Dee Okonkwo has been ready since tick 0. No other ready agent was in that skill group.",
    "Tick 7 · complete · Wren Patel finished. Dee Okonkwo entered wrap-up.",
    "Tick 9 · ready · Dee Okonkwo finished wrap-up and is ready.",
  ],
  "rona-reroute": [
    "Tick 0 · offer · Nile Cho was offered to Cam Ibarra, the longest-available agent in Lantern Support (ready since tick 0). The agent has not answered yet.",
    "Tick 2 · rona · Cam Ibarra did not answer (ring no answer). Nile Cho returned to Lantern Support, and Cam Ibarra is not ready.",
    "Tick 2 · route · Nile Cho (normal) went to Dee Okonkwo, the longest-available agent in Lantern Support. Dee Okonkwo has been ready since tick 1. No other ready agent was in that skill group.",
    "Tick 5 · complete · Nile Cho finished. Dee Okonkwo entered wrap-up.",
    "Tick 7 · ready · Dee Okonkwo finished wrap-up and is ready.",
  ],
  "priority-caller": [
    "Tick 0 · enqueue · Quinn Moss (normal) entered Maple Care. No ready agent in that skill group.",
    "Tick 2 · enqueue · Sage Holt (priority) entered Maple Care. No ready agent in that skill group.",
    "Tick 4 · route · Sage Holt (priority) was served before Quinn Moss, who arrived earlier and is still waiting. Longest-available agent: Ada Lin (ready since tick 4).",
    "Tick 6 · complete · Sage Holt finished. Ada Lin entered wrap-up.",
    "Tick 7 · ready · Ada Lin finished wrap-up and is ready.",
    "Tick 7 · route · Quinn Moss (normal) went to Ada Lin, the longest-available agent in Maple Care. Ada Lin has been ready since tick 7. No other ready agent was in that skill group.",
  ],
  "precision-queue": [
    "Tick 0 · step · Step 1 of 3 on Birch Precision. Waited 0 ticks. Requires billing at least 8. Nia Shah is ready with billing 4, which is too low, so the caller keeps waiting.",
    "Tick 2 · step · Step 2 of 3 on Birch Precision. Waited 2 ticks. Requires billing at least 6. Nia Shah is ready with billing 4, which is too low, so the caller keeps waiting.",
    "Tick 4 · step · Step 3 of 3 on Birch Precision. Waited 4 ticks. Requires billing at least 3. Nia Shah is ready with billing 4 and matches this step.",
    "Tick 4 · route · Fern Adler (normal) went to Nia Shah, the longest-available agent in Birch Precision. Nia Shah has been ready since tick 0. No other ready agent was in that skill group.",
  ],
  "ready-not-eligible": [
    "Tick 0 · enqueue · Ida Pell (normal) entered Harbor Billing. No ready agent in that skill group.",
    "Tick 0 · hold · Ada Lin is ready in Help desk but is not in the Harbor Billing skill group, so the caller keeps waiting.",
  ],
  "self-service": [
    "Tick 0 · service · Lark Nguyen entered voice treatment. The script has not placed this caller in a queue.",
    "Tick 3 · exit · Lark Nguyen left voice treatment and entered the Orchard Desk queue.",
    "Tick 3 · route · Lark Nguyen (normal) went to Jo Patel, the longest-available agent in Orchard Desk. Jo Patel has been ready since tick 0. No other ready agent was in that skill group.",
  ],
};

const EXPECTED_FINAL: Record<string, FinalState> = {
  "basic-route": {
    scenarioId: "basic-route",
    tick: 12,
    seed: LAB_SEED,
    agents: [
      { id: "ag-ada", state: "ready", readySince: 11, ronaCount: 0, callId: null },
      { id: "ag-ben", state: "ready", readySince: 3, ronaCount: 0, callId: null },
    ],
    calls: [
      {
        id: "call-river",
        state: "completed",
        priority: "normal",
        arrivedAt: 5,
        answeredAt: 5,
        agentId: "ag-ada",
        queueId: "q-harbor",
      },
    ],
    waitingByQueue: { "q-harbor": [] },
  },
  "queue-overflow": {
    scenarioId: "queue-overflow",
    tick: 10,
    seed: LAB_SEED,
    agents: [
      { id: "ag-cam", state: "not_ready", readySince: null, ronaCount: 0, callId: null },
      { id: "ag-dee", state: "ready", readySince: 9, ronaCount: 0, callId: null },
    ],
    calls: [
      {
        id: "call-wren",
        state: "completed",
        priority: "normal",
        arrivedAt: 0,
        answeredAt: 3,
        agentId: "ag-dee",
        queueId: "q-help",
      },
    ],
    waitingByQueue: { "q-orders": [], "q-help": [] },
  },
  "rona-reroute": {
    scenarioId: "rona-reroute",
    tick: 8,
    seed: LAB_SEED,
    agents: [
      { id: "ag-cam", state: "not_ready", readySince: null, ronaCount: 1, callId: null },
      { id: "ag-dee", state: "ready", readySince: 7, ronaCount: 0, callId: null },
    ],
    calls: [
      {
        id: "call-nile",
        state: "completed",
        priority: "normal",
        arrivedAt: 0,
        answeredAt: 2,
        agentId: "ag-dee",
        queueId: "q-lantern",
      },
    ],
    waitingByQueue: { "q-lantern": [] },
  },
  "priority-caller": {
    scenarioId: "priority-caller",
    tick: 8,
    seed: LAB_SEED,
    agents: [{ id: "ag-ada", state: "talking", readySince: null, ronaCount: 0, callId: "call-quinn" }],
    calls: [
      {
        id: "call-quinn",
        state: "talking",
        priority: "normal",
        arrivedAt: 0,
        answeredAt: 7,
        agentId: "ag-ada",
        queueId: "q-maple",
      },
      {
        id: "call-sage",
        state: "completed",
        priority: "priority",
        arrivedAt: 2,
        answeredAt: 4,
        agentId: "ag-ada",
        queueId: "q-maple",
      },
    ],
    waitingByQueue: { "q-maple": [] },
  },
  "precision-queue": {
    scenarioId: "precision-queue",
    tick: 6,
    seed: LAB_SEED,
    agents: [{ id: "ag-nia", state: "talking", readySince: null, ronaCount: 0, callId: "call-fern" }],
    calls: [
      {
        id: "call-fern",
        state: "talking",
        priority: "normal",
        arrivedAt: 0,
        answeredAt: 4,
        agentId: "ag-nia",
        queueId: "q-birch",
      },
    ],
    waitingByQueue: { "q-birch": [] },
  },
  "ready-not-eligible": {
    scenarioId: "ready-not-eligible",
    tick: 4,
    seed: LAB_SEED,
    agents: [{ id: "ag-ada", state: "ready", readySince: 0, ronaCount: 0, callId: null }],
    calls: [
      {
        id: "call-ida",
        state: "waiting",
        priority: "normal",
        arrivedAt: 0,
        answeredAt: null,
        agentId: null,
        queueId: "q-harbor",
      },
    ],
    waitingByQueue: { "q-harbor": ["call-ida"] },
  },
  "self-service": {
    scenarioId: "self-service",
    tick: 5,
    seed: LAB_SEED,
    agents: [{ id: "ag-jo", state: "talking", readySince: null, ronaCount: 0, callId: "call-lark" }],
    calls: [
      {
        id: "call-lark",
        state: "talking",
        priority: "normal",
        arrivedAt: 0,
        answeredAt: 3,
        agentId: "ag-jo",
        queueId: "q-orchard",
      },
    ],
    waitingByQueue: { "q-orchard": [] },
  },
};

test("T1 each scenario matches the fixed seed and expected final state", () => {
  assert.equal(SCENARIOS.length, 7);
  for (const scenario of SCENARIOS) {
    assert.equal(scenario.seed, LAB_SEED);
    const result = simulate(scenario);
    const expected = EXPECTED_FINAL[scenario.id];
    assert.ok(expected, scenario.id);
    assert.deepEqual(result.finalState, expected);
    assert.equal(result.seed, LAB_SEED);
    console.log(`T1 ${scenario.id} seed=${result.seed} final=${JSON.stringify(result.finalState)}`);
  }
});

test("T2 explanation log has exactly one line per routing decision", () => {
  for (const scenario of SCENARIOS) {
    const result = simulate(scenario);
    const expected = EXPECTED_LOG[scenario.id];
    assert.ok(expected, scenario.id);
    assert.equal(result.log.length, result.decisions.length);
    assert.equal(result.log.length, expected.length);
    for (let index = 0; index < result.decisions.length; index += 1) {
      const decision = result.decisions[index];
      assert.ok(decision);
      assert.equal(result.log[index], decision.line);
      assert.equal(decision.line, expected[index]);
      assert.equal(decision.line.split("\n").length, 1);
      assert.equal(decision.line.length > 0, true);
    }
    const frame = result.frames[result.frames.length - 1];
    assert.ok(frame);
    assert.equal(frame.log.length, result.decisions.length);
    console.log(`T2 ${scenario.id} lines=${result.log.length}`);
    console.log(result.log.join("\n"));
  }
});

test("T4 a priority caller is served before an earlier normal caller", () => {
  const scenario = SCENARIOS.find((item) => item.id === "priority-caller");
  assert.ok(scenario);
  const result = simulate(scenario);
  const quinn = result.finalState.calls.find((call) => call.id === "call-quinn");
  const sage = result.finalState.calls.find((call) => call.id === "call-sage");
  assert.ok(quinn);
  assert.ok(sage);
  assert.equal(quinn.arrivedAt < sage.arrivedAt, true);
  assert.ok(sage.answeredAt !== null);
  assert.ok(quinn.answeredAt !== null);
  assert.equal(sage.answeredAt < quinn.answeredAt, true);
  const sageRoute = result.decisions.find((decision) => decision.kind === "route" && decision.callId === "call-sage");
  const quinnRoute = result.decisions.find((decision) => decision.kind === "route" && decision.callId === "call-quinn");
  assert.ok(sageRoute);
  assert.ok(quinnRoute);
  assert.equal(sageRoute.tick < quinnRoute.tick, true);
  assert.match(sageRoute.line, /Sage Holt \(priority\) was served before Quinn Moss/);
  console.log(
    `T4 quinn arrived ${quinn.arrivedAt} answered ${quinn.answeredAt}; sage arrived ${sage.arrivedAt} answered ${sage.answeredAt}`,
  );
});

test("precision queue widens through 3 steps with one line each", () => {
  const scenario = SCENARIOS.find((item) => item.id === "precision-queue");
  assert.ok(scenario);
  const result = simulate(scenario);
  const steps = result.decisions.filter((decision) => decision.kind === "step");
  assert.equal(steps.length, 3);
  assert.deepEqual(
    steps.map((decision) => decision.tick),
    [0, 2, 4],
  );
  for (const step of steps) {
    assert.equal(step.line.split("\n").length, 1);
  }
  assert.match(steps[0]?.line ?? "", /Step 1 of 3/);
  assert.match(steps[0]?.line ?? "", /too low/);
  assert.match(steps[1]?.line ?? "", /Step 2 of 3/);
  assert.match(steps[2]?.line ?? "", /matches this step/);
  const nia = result.finalState.agents.find((agent) => agent.id === "ag-nia");
  const fern = result.finalState.calls.find((call) => call.id === "call-fern");
  assert.equal(nia?.state, "talking");
  assert.equal(fern?.answeredAt, 4);
  console.log(`precision steps=${steps.length} answered=${fern?.answeredAt}`);
});

test("a ready agent outside the skill group does not take the caller", () => {
  const scenario = SCENARIOS.find((item) => item.id === "ready-not-eligible");
  assert.ok(scenario);
  const result = simulate(scenario);
  const ida = result.finalState.calls.find((call) => call.id === "call-ida");
  const ada = result.finalState.agents.find((agent) => agent.id === "ag-ada");
  assert.equal(ida?.state, "waiting");
  assert.equal(ida?.agentId, null);
  assert.equal(ada?.state, "ready");
  const hold = result.decisions.find((decision) => decision.kind === "hold");
  assert.ok(hold);
  assert.match(hold.line, /Ada Lin is ready/);
  assert.match(hold.line, /is not in the Harbor Billing skill group/);
  assert.equal(hold.line.split("\n").length, 1);
  console.log(`ready-not-eligible ${hold.line}`);
});

test("self-service exits to the queue before an agent is chosen", () => {
  const scenario = SCENARIOS.find((item) => item.id === "self-service");
  assert.ok(scenario);
  const result = simulate(scenario);
  const service = result.decisions.find((decision) => decision.kind === "service");
  const exit = result.decisions.find((decision) => decision.kind === "exit");
  const route = result.decisions.find((decision) => decision.kind === "route");
  assert.ok(service);
  assert.ok(exit);
  assert.ok(route);
  assert.equal(service.tick < exit.tick, true);
  assert.equal(exit.tick, route.tick);
  const lark = result.finalState.calls.find((call) => call.id === "call-lark");
  assert.equal(lark?.answeredAt, exit.tick);
  assert.match(exit.line, /left voice treatment and entered the Orchard Desk queue/);
  console.log(`self-service exit tick ${exit.tick} answered ${lark?.answeredAt}`);
});

test("longest available prefers the earlier ready time, and the seed breaks ties", () => {
  const earlier = { id: "ag-ada", readySince: 0 };
  const later = { id: "ag-ben", readySince: 4 };
  assert.equal(selectLongestAvailable([later, earlier], 1)?.id, "ag-ada");
  assert.equal(selectLongestAvailable([later, earlier], 99991)?.id, "ag-ada");

  const tied = [
    { id: "ag-ivy", readySince: 2 },
    { id: "ag-joel", readySince: 2 },
  ];
  const atLabSeed = selectLongestAvailable(tied, LAB_SEED);
  assert.ok(atLabSeed);
  const expectedId =
    tieBreak(LAB_SEED, "ag-ivy") < tieBreak(LAB_SEED, "ag-joel") ? "ag-ivy" : "ag-joel";
  assert.equal(atLabSeed.id, expectedId);
  let flipped: number | null = null;
  for (let seed = 1; seed < 4000; seed += 1) {
    const winner = selectLongestAvailable(tied, seed);
    if (winner && winner.id !== atLabSeed.id) {
      flipped = seed;
      break;
    }
  }
  assert.notEqual(flipped, null);
  console.log(`tie-break seed ${LAB_SEED} picks ${atLabSeed.id}; seed ${flipped} flips`);
});

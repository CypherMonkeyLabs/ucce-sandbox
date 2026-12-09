import {
  lineComplete,
  lineEnqueue,
  lineExit,
  lineHold,
  lineOffer,
  lineOverflow,
  lineReady,
  lineRona,
  lineRoute,
  lineService,
  lineStep,
} from "./format.ts";
import { compareWaiting, selectLongestAvailable } from "./select.ts";
import type {
  AgentRuntime,
  CallRuntime,
  CallState,
  Decision,
  FinalState,
  Frame,
  PrecisionStep,
  QueueDef,
  Scenario,
  SimResult,
  SkillGroup,
} from "./types.ts";

function mustGroup(scenario: Scenario, id: string): SkillGroup {
  const found = scenario.skillGroups.find((group) => group.id === id);
  if (!found) {
    throw new Error(`Missing skill group ${id} in ${scenario.id}`);
  }
  return found;
}

function mustQueue(scenario: Scenario, id: string): QueueDef {
  const found = scenario.queues.find((queue) => queue.id === id);
  if (!found) {
    throw new Error(`Missing queue ${id} in ${scenario.id}`);
  }
  return found;
}

function skillForQueue(scenario: Scenario, queueId: string): string {
  const queue = mustQueue(scenario, queueId);
  return mustGroup(scenario, queue.skillGroupId).skill;
}

function cloneAgents(agents: AgentRuntime[]): AgentRuntime[] {
  return agents.map((agent) => ({ ...agent }));
}

function cloneCalls(calls: CallRuntime[]): CallRuntime[] {
  return calls.map((call) => ({ ...call }));
}

function buildFrame(
  scenario: Scenario,
  tick: number,
  agents: AgentRuntime[],
  calls: CallRuntime[],
  decisions: Decision[],
): Frame {
  return {
    tick,
    endTick: scenario.endTick,
    agents: agents.map((agent) => {
      const group = mustGroup(scenario, agent.skillGroupId);
      const offered = calls.find((call) => call.id === agent.callId && call.state === "ringing");
      const talking = calls.find((call) => call.agentId === agent.id && call.state === "talking");
      return {
        id: agent.id,
        name: agent.name,
        skillGroupName: group.name,
        state: agent.state,
        readySince: agent.readySince,
        ronaCount: agent.ronaCount,
        offeredCaller: offered ? offered.callerName : null,
        talkingCaller: talking ? talking.callerName : null,
        attributeLine:
          Object.keys(agent.attributes).length === 0
            ? null
            : Object.entries(agent.attributes)
                .map(([name, value]) => `${name} ${value}`)
                .join(", "),
      };
    }),
    queues: scenario.queues.map((queue) => ({
      id: queue.id,
      name: queue.name,
      note:
        queue.precisionSteps && queue.precisionSteps.length > 0
          ? `Precision queue, ${queue.precisionSteps.length} steps`
          : null,
      treating: calls
        .filter((call) => call.state === "treatment" && call.queueId === queue.id)
        .map((call) => ({
          id: call.id,
          callerName: call.callerName,
          priority: call.priority,
          waited: 0,
        })),
      waiting: calls
        .filter((call) => call.state === "waiting" && call.queueId === queue.id)
        .sort(compareWaiting)
        .map((call) => ({
          id: call.id,
          callerName: call.callerName,
          priority: call.priority,
          waited: call.enqueuedAt === null ? 0 : tick - call.enqueuedAt,
        })),
      handled: calls
        .filter((call) => call.state === "completed" && call.queueId === queue.id)
        .map((call) => ({
          id: call.id,
          callerName: call.callerName,
          agentName: agents.find((agent) => agent.id === call.agentId)?.name ?? null,
        })),
    })),
    log: decisions.map((decision) => ({ ...decision })),
  };
}

function finalState(
  scenario: Scenario,
  tick: number,
  agents: AgentRuntime[],
  calls: CallRuntime[],
): FinalState {
  const waitingByQueue: Record<string, string[]> = {};
  for (const queue of scenario.queues) {
    waitingByQueue[queue.id] = calls
      .filter((call) => call.state === "waiting" && call.queueId === queue.id)
      .sort(compareWaiting)
      .map((call) => call.id);
  }
  return {
    scenarioId: scenario.id,
    tick,
    seed: scenario.seed,
    agents: agents.map((agent) => ({
      id: agent.id,
      state: agent.state,
      readySince: agent.readySince,
      ronaCount: agent.ronaCount,
      callId: agent.callId,
    })),
    calls: calls.map((call) => {
      const state: Exclude<CallState, "arrived"> =
        call.state === "arrived" ? "waiting" : call.state;
      return {
        id: call.id,
        state,
        priority: call.priority,
        arrivedAt: call.arrivedAt,
        answeredAt: call.answeredAt,
        agentId: call.agentId,
        queueId: call.queueId,
      };
    }),
    waitingByQueue,
  };
}

function readyAgentsFor(agents: AgentRuntime[], queue: QueueDef, tick: number): AgentRuntime[] {
  return agents.filter(
    (agent) =>
      agent.skillGroupId === queue.skillGroupId &&
      agent.state === "ready" &&
      agent.callId === null &&
      agent.readySince !== null &&
      agent.readySince <= tick,
  );
}

function attributeValue(agent: AgentRuntime, name: string): number {
  return agent.attributes[name] ?? 0;
}

function activeStepIndex(steps: readonly PrecisionStep[], waited: number): number {
  let active = 0;
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];
    if (step && waited >= step.afterTicks) {
      active = index;
    }
  }
  return active;
}

function waitedTicks(call: CallRuntime, tick: number): number {
  return call.enqueuedAt === null ? 0 : tick - call.enqueuedAt;
}

/**
 * Run one scenario from tick 0 through endTick.
 * Order inside a tick: arrivals, scripted agent changes, talk end, wrap end,
 * ring-no-answer, overflow, voice-treatment exit, precision-queue steps,
 * then longest-available routing.
 * Each routing decision appends exactly one log line.
 */
export function simulate(scenario: Scenario): SimResult {
  const agents: AgentRuntime[] = scenario.agents.map((agent) => ({
    id: agent.id,
    name: agent.name,
    skillGroupId: agent.skillGroupId,
    state: agent.state,
    readySince: agent.readySince,
    answers: agent.answers,
    attributes: { ...(agent.attributes ?? {}) },
    ronaCount: 0,
    callId: null,
    wrapUntil: null,
  }));
  const calls: CallRuntime[] = [];
  const decisions: Decision[] = [];
  const frames: Frame[] = [];

  function record(
    tick: number,
    kind: Decision["kind"],
    line: string,
    callId: string | null,
    agentId: string | null,
    queueId: string | null,
  ): void {
    if (line.includes("\n") || line.length === 0) {
      throw new Error(`Decision line must be one non-empty line (${scenario.id} tick ${tick})`);
    }
    decisions.push({ tick, kind, line, callId, agentId, queueId });
  }

  for (let tick = 0; tick <= scenario.endTick; tick += 1) {
    for (const arrival of scenario.arrivals) {
      if (arrival.tick !== tick) {
        continue;
      }
      const treatmentTicks = arrival.treatmentTicks ?? 0;
      calls.push({
        id: arrival.id,
        callerName: arrival.callerName,
        priority: arrival.priority,
        arrivedAt: tick,
        state: treatmentTicks > 0 ? "treatment" : "arrived",
        queueId: arrival.queueId,
        skill: skillForQueue(scenario, arrival.queueId),
        agentId: null,
        enqueuedAt: null,
        offeredAt: null,
        answeredAt: null,
        treatmentUntil: treatmentTicks > 0 ? tick + treatmentTicks : null,
        precisionLogged: -1,
        holdLogged: false,
      });
      if (treatmentTicks > 0) {
        record(
          tick,
          "service",
          lineService({ tick, callerName: arrival.callerName }),
          arrival.id,
          null,
          arrival.queueId,
        );
      }
    }

    for (const event of scenario.agentEvents) {
      if (event.tick !== tick) {
        continue;
      }
      const agent = agents.find((item) => item.id === event.agentId);
      if (!agent) {
        throw new Error(`Missing agent ${event.agentId} in ${scenario.id}`);
      }
      if (agent.state === "talking" || agent.state === "wrap_up" || agent.callId !== null) {
        continue;
      }
      agent.state = event.state;
      agent.readySince = event.state === "ready" ? tick : null;
    }

    for (const call of calls) {
      if (call.state !== "talking" || call.answeredAt === null) {
        continue;
      }
      if (tick < call.answeredAt + scenario.talkTicks) {
        continue;
      }
      const agent = agents.find((item) => item.id === call.agentId);
      if (!agent) {
        throw new Error(`Call ${call.id} has no agent at complete`);
      }
      call.state = "completed";
      agent.state = "wrap_up";
      agent.callId = null;
      agent.readySince = null;
      agent.wrapUntil = tick + scenario.wrapTicks;
      record(
        tick,
        "complete",
        lineComplete({ tick, callerName: call.callerName, agentName: agent.name }),
        call.id,
        agent.id,
        call.queueId,
      );
    }

    for (const agent of agents) {
      if (agent.state !== "wrap_up" || agent.wrapUntil === null) {
        continue;
      }
      if (tick < agent.wrapUntil) {
        continue;
      }
      agent.state = "ready";
      agent.readySince = tick;
      agent.wrapUntil = null;
      record(tick, "ready", lineReady({ tick, agentName: agent.name }), null, agent.id, null);
    }

    for (const call of calls) {
      if (call.state !== "ringing" || call.offeredAt === null) {
        continue;
      }
      if (tick < call.offeredAt + scenario.ronaAfterTicks) {
        continue;
      }
      const agent = agents.find((item) => item.id === call.agentId);
      if (!agent) {
        throw new Error(`Call ${call.id} has no agent at ring no answer`);
      }
      const queue = mustQueue(scenario, call.queueId);
      call.state = "waiting";
      call.agentId = null;
      call.offeredAt = null;
      if (call.enqueuedAt === null) {
        call.enqueuedAt = tick;
      }
      agent.state = "not_ready";
      agent.callId = null;
      agent.readySince = null;
      agent.ronaCount += 1;
      record(
        tick,
        "rona",
        lineRona({
          tick,
          agentName: agent.name,
          callerName: call.callerName,
          queueName: queue.name,
        }),
        call.id,
        agent.id,
        queue.id,
      );
    }

    const overflowCandidates = calls.filter((call) => {
      if (call.state !== "waiting" || call.enqueuedAt === null) {
        return false;
      }
      const queue = mustQueue(scenario, call.queueId);
      if (queue.overflowQueueId === null || queue.overflowAfterTicks === null) {
        return false;
      }
      return tick >= call.enqueuedAt + queue.overflowAfterTicks;
    });
    for (const call of overflowCandidates) {
      const from = mustQueue(scenario, call.queueId);
      if (from.overflowQueueId === null || from.overflowAfterTicks === null || call.enqueuedAt === null) {
        continue;
      }
      const dest = mustQueue(scenario, from.overflowQueueId);
      const waited = tick - call.enqueuedAt;
      call.queueId = dest.id;
      call.skill = mustGroup(scenario, dest.skillGroupId).skill;
      call.enqueuedAt = tick;
      record(
        tick,
        "overflow",
        lineOverflow({
          tick,
          callerName: call.callerName,
          waited,
          fromQueue: from.name,
          toQueue: dest.name,
        }),
        call.id,
        null,
        dest.id,
      );
    }

    for (const call of calls) {
      if (call.state !== "treatment" || call.treatmentUntil === null || tick < call.treatmentUntil) {
        continue;
      }
      const queue = mustQueue(scenario, call.queueId);
      call.state = "arrived";
      call.treatmentUntil = null;
      record(
        tick,
        "exit",
        lineExit({ tick, callerName: call.callerName, queueName: queue.name }),
        call.id,
        null,
        queue.id,
      );
    }

    for (const call of calls) {
      if (call.state !== "arrived" && call.state !== "waiting") {
        continue;
      }
      const queue = mustQueue(scenario, call.queueId);
      const steps = queue.precisionSteps;
      if (!steps || steps.length === 0) {
        continue;
      }
      const waited = waitedTicks(call, tick);
      const active = activeStepIndex(steps, waited);
      for (let index = call.precisionLogged + 1; index <= active; index += 1) {
        const step = steps[index];
        if (!step) {
          continue;
        }
        const readyHere = readyAgentsFor(agents, queue, tick);
        const low = readyHere
          .filter((agent) => attributeValue(agent, step.attribute) < step.minimum)
          .map((agent) => ({ name: agent.name, value: attributeValue(agent, step.attribute) }));
        const matched = readyHere
          .filter((agent) => attributeValue(agent, step.attribute) >= step.minimum)
          .map((agent) => ({ name: agent.name, value: attributeValue(agent, step.attribute) }));
        record(
          tick,
          "step",
          lineStep({
            tick,
            stepNumber: index + 1,
            stepCount: steps.length,
            queueName: queue.name,
            waited,
            attribute: step.attribute,
            minimum: step.minimum,
            low,
            matched,
          }),
          call.id,
          null,
          queue.id,
        );
        call.precisionLogged = index;
      }
      if (call.state === "arrived") {
        call.state = "waiting";
        call.enqueuedAt = tick;
      }
    }

    let guard = 0;
    const guardLimit = calls.length + scenario.queues.length + 5;
    for (;;) {
      guard += 1;
      if (guard > guardLimit) {
        throw new Error(`Routing did not settle in ${scenario.id} at tick ${tick}`);
      }
      let progressed = false;
      for (const queue of scenario.queues) {
        const candidates = calls
          .filter(
            (call) =>
              (call.state === "arrived" || call.state === "waiting") && call.queueId === queue.id,
          )
          .sort(compareWaiting);
        const call = candidates[0];
        if (!call) {
          continue;
        }
        const steps = queue.precisionSteps;
        const pool =
          steps && steps.length > 0
            ? readyAgentsFor(agents, queue, tick).filter((agent) => {
                const step = steps[activeStepIndex(steps, waitedTicks(call, tick))];
                return step ? attributeValue(agent, step.attribute) >= step.minimum : false;
              })
            : readyAgentsFor(agents, queue, tick);
        const agent = selectLongestAvailable(pool, scenario.seed);
        if (!agent || agent.readySince === null) {
          continue;
        }
        const readySince = agent.readySince;
        const others = pool
          .filter((item) => item.id !== agent.id && item.readySince !== null)
          .sort((left, right) => (left.readySince ?? 0) - (right.readySince ?? 0))
          .map((item) => ({ name: item.name, readySince: item.readySince ?? 0 }));
        const passed = calls
          .filter(
            (item) =>
              item.id !== call.id &&
              item.queueId === queue.id &&
              (item.state === "arrived" || item.state === "waiting") &&
              item.priority === "normal" &&
              item.arrivedAt < call.arrivedAt,
          )
          .sort(compareWaiting)[0];
        if (agent.answers) {
          call.state = "talking";
          call.agentId = agent.id;
          call.answeredAt = tick;
          call.offeredAt = null;
          agent.state = "talking";
          agent.callId = call.id;
          agent.readySince = null;
          record(
            tick,
            "route",
            lineRoute({
              tick,
              callerName: call.callerName,
              priority: call.priority,
              agentName: agent.name,
              readySince,
              queueName: queue.name,
              others,
              passedOver: passed ? { name: passed.callerName } : null,
            }),
            call.id,
            agent.id,
            queue.id,
          );
        } else {
          call.state = "ringing";
          call.agentId = agent.id;
          call.offeredAt = tick;
          agent.callId = call.id;
          record(
            tick,
            "offer",
            lineOffer({
              tick,
              callerName: call.callerName,
              agentName: agent.name,
              queueName: queue.name,
              readySince: agent.readySince,
            }),
            call.id,
            agent.id,
            queue.id,
          );
        }
        progressed = true;
        break;
      }
      if (!progressed) {
        break;
      }
    }

    for (const call of calls) {
      if (call.state !== "arrived") {
        continue;
      }
      const queue = mustQueue(scenario, call.queueId);
      call.state = "waiting";
      call.enqueuedAt = tick;
      record(
        tick,
        "enqueue",
        lineEnqueue({
          tick,
          callerName: call.callerName,
          priority: call.priority,
          queueName: queue.name,
        }),
        call.id,
        null,
        queue.id,
      );
      if (call.holdLogged || queue.precisionSteps?.length || queue.overflowQueueId !== null) {
        continue;
      }
      const outsiders = agents.filter(
        (agent) =>
          agent.state === "ready" &&
          agent.callId === null &&
          agent.skillGroupId !== queue.skillGroupId &&
          agent.readySince !== null &&
          agent.readySince <= tick,
      );
      const outsider = outsiders[0];
      if (!outsider) {
        continue;
      }
      const group = mustGroup(scenario, outsider.skillGroupId);
      call.holdLogged = true;
      record(
        tick,
        "hold",
        lineHold({
          tick,
          agentName: outsider.name,
          agentGroup: group.name,
          queueName: queue.name,
        }),
        call.id,
        outsider.id,
        queue.id,
      );
    }

    frames.push(buildFrame(scenario, tick, cloneAgents(agents), cloneCalls(calls), decisions));
  }

  const lastTick = scenario.endTick;
  return {
    scenarioId: scenario.id,
    seed: scenario.seed,
    decisions,
    log: decisions.map((decision) => decision.line),
    frames,
    finalState: finalState(scenario, lastTick, agents, calls),
  };
}

import type { Priority } from "./types.ts";

export function lineEnqueue(input: {
  tick: number;
  callerName: string;
  priority: Priority;
  queueName: string;
}): string {
  return `Tick ${input.tick} · enqueue · ${input.callerName} (${input.priority}) entered ${input.queueName}. No ready agent in that skill group.`;
}

export function lineRoute(input: {
  tick: number;
  callerName: string;
  priority: Priority;
  agentName: string;
  readySince: number;
  queueName: string;
  others: { name: string; readySince: number }[];
  passedOver: { name: string } | null;
}): string {
  if (input.passedOver && input.priority === "priority") {
    return `Tick ${input.tick} · route · ${input.callerName} (priority) was served before ${input.passedOver.name}, who arrived earlier and is still waiting. Longest-available agent: ${input.agentName} (ready since tick ${input.readySince}).`;
  }
  const others =
    input.others.length === 0
      ? " No other ready agent was in that skill group."
      : ` ${input.others
          .map((other) => `${other.name} has been ready since tick ${other.readySince}.`)
          .join(" ")}`;
  return `Tick ${input.tick} · route · ${input.callerName} (${input.priority}) went to ${input.agentName}, the longest-available agent in ${input.queueName}. ${input.agentName} has been ready since tick ${input.readySince}.${others}`;
}

export function lineOffer(input: {
  tick: number;
  callerName: string;
  agentName: string;
  queueName: string;
  readySince: number;
}): string {
  return `Tick ${input.tick} · offer · ${input.callerName} was offered to ${input.agentName}, the longest-available agent in ${input.queueName} (ready since tick ${input.readySince}). The agent has not answered yet.`;
}

export function lineRona(input: {
  tick: number;
  agentName: string;
  callerName: string;
  queueName: string;
}): string {
  return `Tick ${input.tick} · rona · ${input.agentName} did not answer (ring no answer). ${input.callerName} returned to ${input.queueName}, and ${input.agentName} is not ready.`;
}

export function lineOverflow(input: {
  tick: number;
  callerName: string;
  waited: number;
  fromQueue: string;
  toQueue: string;
}): string {
  return `Tick ${input.tick} · overflow · ${input.callerName} waited ${input.waited} ticks on ${input.fromQueue} and moved to the ${input.toQueue} queue.`;
}

export function lineComplete(input: {
  tick: number;
  callerName: string;
  agentName: string;
}): string {
  return `Tick ${input.tick} · complete · ${input.callerName} finished. ${input.agentName} entered wrap-up.`;
}

export function lineReady(input: { tick: number; agentName: string }): string {
  return `Tick ${input.tick} · ready · ${input.agentName} finished wrap-up and is ready.`;
}

export function lineStep(input: {
  tick: number;
  stepNumber: number;
  stepCount: number;
  queueName: string;
  waited: number;
  attribute: string;
  minimum: number;
  low: { name: string; value: number }[];
  matched: { name: string; value: number }[];
}): string {
  let reason = "No ready agent meets this step.";
  const matched = input.matched[0];
  const low = input.low[0];
  if (matched) {
    reason = `${matched.name} is ready with ${input.attribute} ${matched.value} and matches this step.`;
  } else if (low && input.low.length === 1) {
    reason = `${low.name} is ready with ${input.attribute} ${low.value}, which is too low, so the caller keeps waiting.`;
  } else if (input.low.length > 1) {
    const names = input.low.map((agent) => agent.name).join(" and ");
    reason = `${names} are ready, and each ${input.attribute} value is too low, so the caller keeps waiting.`;
  }
  return `Tick ${input.tick} · step · Step ${input.stepNumber} of ${input.stepCount} on ${input.queueName}. Waited ${input.waited} ticks. Requires ${input.attribute} at least ${input.minimum}. ${reason}`;
}

export function lineHold(input: {
  tick: number;
  agentName: string;
  agentGroup: string;
  queueName: string;
}): string {
  return `Tick ${input.tick} · hold · ${input.agentName} is ready in ${input.agentGroup} but is not in the ${input.queueName} skill group, so the caller keeps waiting.`;
}

export function lineService(input: { tick: number; callerName: string }): string {
  return `Tick ${input.tick} · service · ${input.callerName} entered voice treatment. The script has not placed this caller in a queue.`;
}

export function lineExit(input: { tick: number; callerName: string; queueName: string }): string {
  return `Tick ${input.tick} · exit · ${input.callerName} left voice treatment and entered the ${input.queueName} queue.`;
}

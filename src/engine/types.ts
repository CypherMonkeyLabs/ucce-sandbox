export const LAB_SEED = 10505;

export type AgentState = "ready" | "not_ready" | "talking" | "wrap_up";

export type Priority = "normal" | "priority";

export type CallState = "arrived" | "treatment" | "waiting" | "ringing" | "talking" | "completed";

export type DecisionKind =
  | "enqueue"
  | "route"
  | "offer"
  | "rona"
  | "overflow"
  | "complete"
  | "ready"
  | "step"
  | "hold"
  | "service"
  | "exit";

export interface SkillGroup {
  id: string;
  name: string;
  skill: string;
}

export interface PrecisionStep {
  afterTicks: number;
  attribute: string;
  minimum: number;
}

export interface QueueDef {
  id: string;
  name: string;
  skillGroupId: string;
  overflowQueueId: string | null;
  overflowAfterTicks: number | null;
  precisionSteps?: PrecisionStep[];
}

export interface AgentDef {
  id: string;
  name: string;
  skillGroupId: string;
  state: AgentState;
  readySince: number | null;
  answers: boolean;
  attributes?: Record<string, number>;
}

export interface Arrival {
  tick: number;
  id: string;
  callerName: string;
  priority: Priority;
  queueId: string;
  treatmentTicks?: number;
}

export interface AgentEvent {
  tick: number;
  agentId: string;
  state: "ready" | "not_ready";
}

export interface Scenario {
  id: string;
  title: string;
  blurb: string;
  seed: number;
  ronaAfterTicks: number;
  talkTicks: number;
  wrapTicks: number;
  endTick: number;
  skillGroups: SkillGroup[];
  queues: QueueDef[];
  agents: AgentDef[];
  arrivals: Arrival[];
  agentEvents: AgentEvent[];
}

export interface AgentRuntime {
  id: string;
  name: string;
  skillGroupId: string;
  state: AgentState;
  readySince: number | null;
  answers: boolean;
  attributes: Record<string, number>;
  ronaCount: number;
  callId: string | null;
  wrapUntil: number | null;
}

export interface CallRuntime {
  id: string;
  callerName: string;
  priority: Priority;
  arrivedAt: number;
  state: CallState;
  queueId: string;
  skill: string;
  agentId: string | null;
  enqueuedAt: number | null;
  offeredAt: number | null;
  answeredAt: number | null;
  treatmentUntil: number | null;
  precisionLogged: number;
  holdLogged: boolean;
}

export interface Decision {
  tick: number;
  kind: DecisionKind;
  line: string;
  callId: string | null;
  agentId: string | null;
  queueId: string | null;
}

export interface AgentView {
  id: string;
  name: string;
  skillGroupName: string;
  state: AgentState;
  readySince: number | null;
  ronaCount: number;
  offeredCaller: string | null;
  talkingCaller: string | null;
  attributeLine: string | null;
}

export interface QueueCallView {
  id: string;
  callerName: string;
  priority: Priority;
  waited: number;
}

export interface HandledView {
  id: string;
  callerName: string;
  agentName: string | null;
}

export interface QueueView {
  id: string;
  name: string;
  note: string | null;
  waiting: QueueCallView[];
  treating: QueueCallView[];
  handled: HandledView[];
}

export interface Frame {
  tick: number;
  endTick: number;
  agents: AgentView[];
  queues: QueueView[];
  log: Decision[];
}

export interface AgentFinal {
  id: string;
  state: AgentState;
  readySince: number | null;
  ronaCount: number;
  callId: string | null;
}

export interface CallFinal {
  id: string;
  state: Exclude<CallState, "arrived">;
  priority: Priority;
  arrivedAt: number;
  answeredAt: number | null;
  agentId: string | null;
  queueId: string;
}

export interface FinalState {
  scenarioId: string;
  tick: number;
  seed: number;
  agents: AgentFinal[];
  calls: CallFinal[];
  waitingByQueue: Record<string, string[]>;
}

export interface SimResult {
  scenarioId: string;
  seed: number;
  decisions: Decision[];
  log: string[];
  frames: Frame[];
  finalState: FinalState;
}

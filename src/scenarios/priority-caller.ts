import { LAB_SEED, type Scenario } from "../engine/types.ts";

/** A later priority caller is served before an earlier normal caller. */
export const priorityCaller: Scenario = {
  id: "priority-caller",
  title: "Priority caller",
  blurb: "The campus practice bank does not step this. Sage Holt is priority, so the script serves Sage before Quinn Moss, who arrived earlier.",
  seed: LAB_SEED,
  ronaAfterTicks: 3,
  talkTicks: 2,
  wrapTicks: 1,
  endTick: 8,
  skillGroups: [{ id: "sg-maple", name: "Maple Care", skill: "care" }],
  queues: [
    {
      id: "q-maple",
      name: "Maple Care",
      skillGroupId: "sg-maple",
      overflowQueueId: null,
      overflowAfterTicks: null,
    },
  ],
  agents: [
    {
      id: "ag-ada",
      name: "Ada Lin",
      skillGroupId: "sg-maple",
      state: "not_ready",
      readySince: null,
      answers: true,
    },
  ],
  arrivals: [
    {
      tick: 0,
      id: "call-quinn",
      callerName: "Quinn Moss",
      priority: "normal",
      queueId: "q-maple",
    },
    {
      tick: 2,
      id: "call-sage",
      callerName: "Sage Holt",
      priority: "priority",
      queueId: "q-maple",
    },
  ],
  agentEvents: [{ tick: 4, agentId: "ag-ada", state: "ready" }],
};

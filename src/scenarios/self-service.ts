import { LAB_SEED, type Scenario } from "../engine/types.ts";

/** Voice treatment runs first. The caller then leaves it and enters the queue. */
export const selfService: Scenario = {
  id: "self-service",
  title: "Self-service exit",
  blurb: "Lark Nguyen starts in voice treatment, then the script exits them into Orchard Desk for Jo Patel.",
  seed: LAB_SEED,
  ronaAfterTicks: 3,
  talkTicks: 10,
  wrapTicks: 2,
  endTick: 5,
  skillGroups: [{ id: "sg-orchard", name: "Orchard Desk", skill: "care" }],
  queues: [
    {
      id: "q-orchard",
      name: "Orchard Desk",
      skillGroupId: "sg-orchard",
      overflowQueueId: null,
      overflowAfterTicks: null,
    },
  ],
  agents: [
    {
      id: "ag-jo",
      name: "Jo Patel",
      skillGroupId: "sg-orchard",
      state: "ready",
      readySince: 0,
      answers: true,
    },
  ],
  arrivals: [
    {
      tick: 0,
      id: "call-lark",
      callerName: "Lark Nguyen",
      priority: "normal",
      queueId: "q-orchard",
      treatmentTicks: 3,
    },
  ],
  agentEvents: [],
};

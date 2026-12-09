import { LAB_SEED, type Scenario } from "../engine/types.ts";

/** A ready agent in another skill group does not take the caller. */
export const readyNotEligible: Scenario = {
  id: "ready-not-eligible",
  title: "Ready, still waiting",
  blurb: "Ada Lin is ready, but she is not in the Harbor Billing skill group, so Ida Pell keeps waiting.",
  seed: LAB_SEED,
  ronaAfterTicks: 3,
  talkTicks: 4,
  wrapTicks: 2,
  endTick: 4,
  skillGroups: [
    { id: "sg-harbor", name: "Harbor Billing", skill: "billing" },
    { id: "sg-help", name: "Help desk", skill: "help" },
  ],
  queues: [
    {
      id: "q-harbor",
      name: "Harbor Billing",
      skillGroupId: "sg-harbor",
      overflowQueueId: null,
      overflowAfterTicks: null,
    },
  ],
  agents: [
    {
      id: "ag-ada",
      name: "Ada Lin",
      skillGroupId: "sg-help",
      state: "ready",
      readySince: 0,
      answers: true,
    },
  ],
  arrivals: [
    {
      tick: 0,
      id: "call-ida",
      callerName: "Ida Pell",
      priority: "normal",
      queueId: "q-harbor",
    },
  ],
  agentEvents: [],
};

import { LAB_SEED, type Scenario } from "../engine/types.ts";

/** Two ready people. The caller goes to whoever has been ready longer. */
export const basicRoute: Scenario = {
  id: "basic-route",
  title: "Basic route",
  blurb: "Queued to an agent. The script picks the longest-available person in the Harbor Billing skill group.",
  seed: LAB_SEED,
  ronaAfterTicks: 3,
  talkTicks: 4,
  wrapTicks: 2,
  endTick: 12,
  skillGroups: [{ id: "sg-harbor", name: "Harbor Billing", skill: "billing" }],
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
      skillGroupId: "sg-harbor",
      state: "ready",
      readySince: 0,
      answers: true,
    },
    {
      id: "ag-ben",
      name: "Ben Ortiz",
      skillGroupId: "sg-harbor",
      state: "not_ready",
      readySince: null,
      answers: true,
    },
  ],
  arrivals: [
    {
      tick: 5,
      id: "call-river",
      callerName: "River Finch",
      priority: "normal",
      queueId: "q-harbor",
    },
  ],
  agentEvents: [{ tick: 3, agentId: "ag-ben", state: "ready" }],
};

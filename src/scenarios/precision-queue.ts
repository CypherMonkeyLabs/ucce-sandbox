import { LAB_SEED, type Scenario } from "../engine/types.ts";

/** A caller widens through three attribute steps. Early steps leave a ready agent unmatched. */
export const precisionQueue: Scenario = {
  id: "precision-queue",
  title: "Precision queue",
  blurb: "Fern Adler widens through three steps. Nia Shah is ready the whole time, and only the third step accepts billing 4.",
  seed: LAB_SEED,
  ronaAfterTicks: 3,
  talkTicks: 10,
  wrapTicks: 2,
  endTick: 6,
  skillGroups: [{ id: "sg-birch", name: "Birch Desk", skill: "billing" }],
  queues: [
    {
      id: "q-birch",
      name: "Birch Precision",
      skillGroupId: "sg-birch",
      overflowQueueId: null,
      overflowAfterTicks: null,
      precisionSteps: [
        { afterTicks: 0, attribute: "billing", minimum: 8 },
        { afterTicks: 2, attribute: "billing", minimum: 6 },
        { afterTicks: 4, attribute: "billing", minimum: 3 },
      ],
    },
  ],
  agents: [
    {
      id: "ag-nia",
      name: "Nia Shah",
      skillGroupId: "sg-birch",
      state: "ready",
      readySince: 0,
      answers: true,
      attributes: { billing: 4 },
    },
  ],
  arrivals: [
    {
      tick: 0,
      id: "call-fern",
      callerName: "Fern Adler",
      priority: "normal",
      queueId: "q-birch",
    },
  ],
  agentEvents: [],
};

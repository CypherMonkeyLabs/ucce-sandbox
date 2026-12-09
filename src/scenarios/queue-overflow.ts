import { LAB_SEED, type Scenario } from "../engine/types.ts";

/** Nobody is ready on the first queue. After the timer, the caller moves. */
export const queueOverflow: Scenario = {
  id: "queue-overflow",
  title: "Queue and overflow",
  blurb: "Controlled overflow. Queue treatment is not an agent ringing. After the timer the caller moves to Help desk.",
  seed: LAB_SEED,
  ronaAfterTicks: 3,
  talkTicks: 4,
  wrapTicks: 2,
  endTick: 10,
  skillGroups: [
    { id: "sg-orders", name: "Order desk", skill: "orders" },
    { id: "sg-help", name: "Help desk", skill: "help" },
  ],
  queues: [
    {
      id: "q-orders",
      name: "Cedar Orders",
      skillGroupId: "sg-orders",
      overflowQueueId: "q-help",
      overflowAfterTicks: 3,
    },
    {
      id: "q-help",
      name: "Help desk",
      skillGroupId: "sg-help",
      overflowQueueId: null,
      overflowAfterTicks: null,
    },
  ],
  agents: [
    {
      id: "ag-cam",
      name: "Cam Ibarra",
      skillGroupId: "sg-orders",
      state: "not_ready",
      readySince: null,
      answers: true,
    },
    {
      id: "ag-dee",
      name: "Dee Okonkwo",
      skillGroupId: "sg-help",
      state: "ready",
      readySince: 0,
      answers: true,
    },
  ],
  arrivals: [
    {
      tick: 0,
      id: "call-wren",
      callerName: "Wren Patel",
      priority: "normal",
      queueId: "q-orders",
    },
  ],
  agentEvents: [],
};

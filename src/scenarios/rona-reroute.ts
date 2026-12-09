import { LAB_SEED, type Scenario } from "../engine/types.ts";

/** The first person does not pick up. The caller is offered again. */
export const ronaReroute: Scenario = {
  id: "rona-reroute",
  title: "Ring no answer",
  blurb: "The offer rings Cam Ibarra. No answer sets Cam not ready, and the script offers Nile Cho to the next ready person.",
  seed: LAB_SEED,
  ronaAfterTicks: 2,
  talkTicks: 3,
  wrapTicks: 2,
  endTick: 8,
  skillGroups: [{ id: "sg-lantern", name: "Lantern Support", skill: "support" }],
  queues: [
    {
      id: "q-lantern",
      name: "Lantern Support",
      skillGroupId: "sg-lantern",
      overflowQueueId: null,
      overflowAfterTicks: null,
    },
  ],
  agents: [
    {
      id: "ag-cam",
      name: "Cam Ibarra",
      skillGroupId: "sg-lantern",
      state: "ready",
      readySince: 0,
      answers: false,
    },
    {
      id: "ag-dee",
      name: "Dee Okonkwo",
      skillGroupId: "sg-lantern",
      state: "not_ready",
      readySince: null,
      answers: true,
    },
  ],
  arrivals: [
    {
      tick: 0,
      id: "call-nile",
      callerName: "Nile Cho",
      priority: "normal",
      queueId: "q-lantern",
    },
  ],
  agentEvents: [{ tick: 1, agentId: "ag-dee", state: "ready" }],
};

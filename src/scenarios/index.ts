import { basicRoute } from "./basic-route.ts";
import { precisionQueue } from "./precision-queue.ts";
import { priorityCaller } from "./priority-caller.ts";
import { queueOverflow } from "./queue-overflow.ts";
import { readyNotEligible } from "./ready-not-eligible.ts";
import { ronaReroute } from "./rona-reroute.ts";
import { selfService } from "./self-service.ts";
import type { Scenario } from "../engine/types.ts";

export const SCENARIOS: readonly Scenario[] = [
  basicRoute,
  queueOverflow,
  ronaReroute,
  priorityCaller,
  precisionQueue,
  readyNotEligible,
  selfService,
];

export function scenarioById(id: string): Scenario {
  const found = SCENARIOS.find((scenario) => scenario.id === id);
  if (!found) {
    throw new Error(`Unknown scenario ${id}`);
  }
  return found;
}

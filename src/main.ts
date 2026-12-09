import { simulate } from "./engine/simulate.ts";
import type { AgentState, Frame, SimResult } from "./engine/types.ts";
import { SCENARIOS } from "./scenarios/index.ts";
import "./style.css";

const results = new Map<string, SimResult>(SCENARIOS.map((scenario) => [scenario.id, simulate(scenario)]));

const app = document.querySelector("#app");
if (!app) {
  throw new Error("Missing #app");
}

const controls = document.createElement("div");
controls.className = "controls";

const scenarioLabel = document.createElement("label");
scenarioLabel.textContent = "Scenario";
const scenarioSelect = document.createElement("select");
scenarioSelect.id = "scenario";
for (const scenario of SCENARIOS) {
  const option = document.createElement("option");
  option.value = scenario.id;
  option.textContent = scenario.title;
  scenarioSelect.append(option);
}
scenarioLabel.append(scenarioSelect);

const playButton = document.createElement("button");
playButton.id = "play";
playButton.className = "primary";
playButton.type = "button";
playButton.textContent = "Play";

const stepButton = document.createElement("button");
stepButton.id = "step";
stepButton.type = "button";
stepButton.textContent = "Step";

const resetButton = document.createElement("button");
resetButton.id = "reset";
resetButton.type = "button";
resetButton.textContent = "Reset";

const tickReadout = document.createElement("span");
tickReadout.id = "tick";
tickReadout.className = "tick-readout";

controls.append(scenarioLabel, playButton, stepButton, resetButton, tickReadout);

const timelineWrap = document.createElement("div");
timelineWrap.className = "timeline-wrap";
const timelineLabel = document.createElement("label");
timelineLabel.textContent = "Timeline";
const timeline = document.createElement("input");
timeline.id = "timeline";
timeline.type = "range";
timeline.min = "0";
timeline.value = "0";
timelineLabel.append(timeline);
timelineWrap.append(timelineLabel);

const blurb = document.createElement("p");
blurb.id = "blurb";
blurb.className = "blurb";

const board = document.createElement("div");
board.className = "board";
const queuePanel = document.createElement("section");
queuePanel.id = "queues";
queuePanel.className = "panel";
queuePanel.setAttribute("aria-label", "Queues");
const agentPanel = document.createElement("section");
agentPanel.id = "agents";
agentPanel.className = "panel";
agentPanel.setAttribute("aria-label", "Agents");
board.append(queuePanel, agentPanel);

const logSection = document.createElement("section");
logSection.className = "log-section panel";
logSection.setAttribute("aria-label", "Explanation log");
const logHeading = document.createElement("h2");
logHeading.textContent = "Explanation log";
const logEmpty = document.createElement("p");
logEmpty.id = "log-empty";
logEmpty.className = "empty";
logEmpty.textContent = "No routing decisions yet.";
const logList = document.createElement("ol");
logList.id = "explanation-log";
logSection.append(logHeading, logEmpty, logList);

const legend = document.createElement("details");
legend.className = "legend";
const legendSummary = document.createElement("summary");
legendSummary.textContent = "What the words mean";
const legendBody = document.createElement("p");
legendBody.textContent =
  "The dialed number already chose a call type, and the call type chose this script. A skill group is the bucket of agents the script queues to. It is not the report bucket. Ready means the person can take the next caller. Not ready means they are signed in and not taking callers. Talking means they are with a caller. Wrap-up means the caller is done and the person is finishing notes. Longest available picks the ready person in that skill group who has been ready the longest. Queue treatment is the wait. It is not the agent phone ringing. Overflow moves a caller who waits past the timer into another queue. Ring no answer means the offered person does not pick up: they become not ready and the caller is offered again. Priority means that caller is chosen ahead of a normal caller who arrived earlier. A precision queue widens by steps: each step asks for an attribute, and a later step accepts a lower value after the wait. A ready person with the wrong attribute, or in a different skill group, does not take the caller. Voice treatment is the self-service branch. The caller enters the queue only after that branch exits.";
legend.append(legendSummary, legendBody);

const pathCard = document.createElement("section");
pathCard.className = "path panel";
pathCard.setAttribute("aria-label", "Routing path");
const pathTitle = document.createElement("h2");
pathTitle.textContent = "Path the campus draws, stepped here";
const pathList = document.createElement("ol");
pathList.className = "path-steps";
for (const label of ["Dialed number", "Call type", "ICM script", "Skill group", "Queue", "Agent"]) {
  const step = document.createElement("li");
  step.textContent = label;
  pathList.append(step);
}
const pathCredit = document.createElement("p");
pathCredit.className = "meta";
pathCredit.textContent =
  "Those stage names are copied from the free UC campus. The campus notes file in this folder has the credit. This page does not call that site.";
const campusNote = document.createElement("p");
campusNote.id = "campus-note";
campusNote.className = "blurb";
pathCard.append(pathTitle, pathList, campusNote, pathCredit);

const CAMPUS_NOTES: Record<string, string> = {
  "basic-route":
    "Campus branch: queued to an agent. Agents log into a skill group, and the script queues to that bucket. This clock then picks the person who has been ready the longest.",
  "queue-overflow":
    "Campus branch: controlled overflow. The caller can hear queue treatment while nobody in that skill group is ready. After the timer, the script moves the caller. Queue audio is not an agent ringing.",
  "rona-reroute":
    "Campus line: the desktop shows Reserved, then the phone must ring. This lab keeps the four agent states and shows that ring as Ringing. No answer is RONA: the agent goes not ready and the caller is offered again.",
  "priority-caller":
    "The campus practice bank names skill groups, queues, and RONA. It does not walk a later priority caller past an earlier normal caller. This script does.",
  "precision-queue":
    "A precision queue is step-based. Fern Adler waits while Nia Shah is ready, because billing 4 misses the first two steps. The third step accepts it.",
  "ready-not-eligible":
    "Ada Lin shows Ready and still does not take Ida Pell. Ada is in a different skill group. The log names that reason.",
  "self-service":
    "Campus branch: self-service. Lark Nguyen stays in voice treatment, then the script exits them into the queue.",
};

app.append(controls, timelineWrap, blurb, pathCard, board, logSection, legend);

let scenarioId = SCENARIOS[0]?.id ?? "basic-route";
let frameIndex = 0;
let timer: ReturnType<typeof setInterval> | null = null;

function currentResult(): SimResult {
  const result = results.get(scenarioId);
  if (!result) {
    throw new Error(`Missing result ${scenarioId}`);
  }
  return result;
}

function stopPlay(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  playButton.textContent = "Play";
  playButton.setAttribute("aria-pressed", "false");
}

function stateLabel(state: AgentState): string {
  switch (state) {
    case "ready":
      return "Ready";
    case "not_ready":
      return "Not ready";
    case "talking":
      return "Talking";
    case "wrap_up":
      return "Wrap-up";
    default: {
      const neverState: never = state;
      return neverState;
    }
  }
}

function renderQueues(frame: Frame): void {
  queuePanel.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = "Queues";
  queuePanel.append(heading);
  for (const queue of frame.queues) {
    const block = document.createElement("article");
    block.className = "queue";
    const title = document.createElement("h3");
    title.textContent = queue.name;
    block.append(title);
    if (queue.note) {
      const note = document.createElement("p");
      note.className = "meta";
      note.textContent = queue.note;
      block.append(note);
    }
    if (queue.treating.length > 0) {
      const treatLabel = document.createElement("p");
      treatLabel.className = "meta";
      treatLabel.textContent = "Voice treatment";
      block.append(treatLabel);
      for (const caller of queue.treating) {
        const row = document.createElement("div");
        row.className = "caller";
        row.textContent = `${caller.callerName} · not in queue yet`;
        block.append(row);
      }
    }
    if (queue.waiting.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No one is waiting.";
      block.append(empty);
    }
    for (const caller of queue.waiting) {
      const row = document.createElement("div");
      row.className = "caller";
      const name = document.createElement("span");
      name.textContent = `${caller.callerName} · waited ${caller.waited}`;
      const badge = document.createElement("span");
      badge.className = `badge ${caller.priority}`;
      badge.textContent = caller.priority === "priority" ? "Priority" : "Normal";
      row.append(name, badge);
      block.append(row);
    }
    if (queue.handled.length > 0) {
      const handledLabel = document.createElement("p");
      handledLabel.className = "meta";
      handledLabel.textContent = "Handled";
      block.append(handledLabel);
      for (const caller of queue.handled) {
        const row = document.createElement("div");
        row.className = "handled";
        row.textContent = caller.agentName
          ? `${caller.callerName} with ${caller.agentName}`
          : caller.callerName;
        block.append(row);
      }
    }
    queuePanel.append(block);
  }
}

function renderAgents(frame: Frame): void {
  agentPanel.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = "Agents";
  agentPanel.append(heading);
  for (const agent of frame.agents) {
    const block = document.createElement("article");
    block.className = "agent";
    const head = document.createElement("div");
    head.className = "agent-head";
    const title = document.createElement("h3");
    title.textContent = agent.name;
    const badge = document.createElement("span");
    badge.className = `badge ${agent.state}`;
    badge.textContent = stateLabel(agent.state);
    head.append(title, badge);
    const meta = document.createElement("p");
    meta.className = "meta";
    const since = agent.readySince === null ? "not ready" : `ready since tick ${agent.readySince}`;
    const missed = agent.ronaCount > 0 ? ` · missed rings ${agent.ronaCount}` : "";
    meta.textContent = `${agent.skillGroupName} · ${since}${missed}`;
    block.append(head, meta);
    if (agent.attributeLine) {
      const attributes = document.createElement("p");
      attributes.className = "meta";
      attributes.textContent = agent.attributeLine;
      block.append(attributes);
    }
    if (agent.offeredCaller) {
      const offer = document.createElement("p");
      offer.className = "meta";
      offer.textContent = `Ringing: ${agent.offeredCaller}`;
      block.append(offer);
    }
    if (agent.talkingCaller) {
      const talking = document.createElement("p");
      talking.className = "meta";
      talking.textContent = `With caller: ${agent.talkingCaller}`;
      block.append(talking);
    }
    agentPanel.append(block);
  }
}

function renderLog(frame: Frame): void {
  logList.replaceChildren();
  logEmpty.hidden = frame.log.length > 0;
  for (const decision of frame.log) {
    const item = document.createElement("li");
    item.dataset.decision = decision.kind;
    item.textContent = decision.line;
    if (decision.tick === frame.tick) {
      item.className = "fresh";
    }
    logList.append(item);
  }
}

function showFrame(index: number): void {
  const result = currentResult();
  const frame = result.frames[index];
  if (!frame) {
    return;
  }
  frameIndex = index;
  const scenario = SCENARIOS.find((item) => item.id === scenarioId);
  blurb.textContent = scenario?.blurb ?? "";
  campusNote.textContent = CAMPUS_NOTES[scenarioId] ?? "";
  timeline.max = String(result.frames.length - 1);
  timeline.value = String(index);
  tickReadout.textContent = `Tick ${frame.tick} of ${frame.endTick}`;
  renderQueues(frame);
  renderAgents(frame);
  renderLog(frame);
}

function loadScenario(id: string): void {
  stopPlay();
  scenarioId = id;
  showFrame(0);
}

function step(): void {
  const result = currentResult();
  if (frameIndex < result.frames.length - 1) {
    showFrame(frameIndex + 1);
  }
  if (frameIndex >= result.frames.length - 1) {
    stopPlay();
  }
}

playButton.addEventListener("click", () => {
  if (timer !== null) {
    stopPlay();
    return;
  }
  const result = currentResult();
  if (frameIndex >= result.frames.length - 1) {
    showFrame(0);
  }
  playButton.textContent = "Pause";
  playButton.setAttribute("aria-pressed", "true");
  timer = setInterval(step, 800);
});

stepButton.addEventListener("click", () => {
  stopPlay();
  step();
});

resetButton.addEventListener("click", () => {
  loadScenario(scenarioId);
});

scenarioSelect.addEventListener("change", () => {
  loadScenario(scenarioSelect.value);
});

timeline.addEventListener("input", () => {
  stopPlay();
  showFrame(Number(timeline.value));
});

loadScenario(scenarioId);

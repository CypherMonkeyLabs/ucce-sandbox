# Design note

LAB. A static page and a deterministic clock. No server, no model key, no phone network.

## Parts

- Scenarios describe skill groups, queues, agents, arrivals, and scripted ready changes.
- The engine walks tick 0 through the last tick. Inside a tick the order is: arrivals, scripted agent changes, end of talk, end of wrap-up, ring no answer, overflow, then routing.
- Routing picks the priority caller first, then the one who arrived earlier. The agent is the one who has been ready the longest. A fixed seed breaks a tie on ready time.
- A precision queue has ordered steps. Each step names an attribute, a minimum, and the wait that must pass before that step is active. The caller moves to the next step only after that wait. Each new step writes one log line. A ready person below the minimum stays ready and is not chosen.
- Voice treatment holds the caller out of the queue. When the treatment timer ends, one line records the exit, and the same tick can route them if someone eligible is ready.
- The page stores one frame per tick. Play, step, and reset only reveal frames. They do not re-decide.

## What changed the draft

The teaching lens changed the draft. The free UC campus already names the path (dialed number, call type, script, skill group, queue, agent) and the branches (queued to an agent, overflow, ring no answer). This page uses those words and steps them. The explanation log stays one line per decision, so a lesson quote is not mixed into the log.

The security lens kept the campus link in the readme and in `CAMPUS.md` only. The built page has no web address, and the content security policy blocks connections. Invented caller names only. No phone numbers.

The experiment lens put the expected final state in the test file, with seed 10505, so the engine cannot grade itself by printing whatever it did.

## Failure modes

- No ready agent in the skill group: the caller waits. That wait is queue treatment, not a ringing phone.
- A ready agent in a different skill group: the caller still waits, and one line names that agent and the group they are in.
- A precision step whose minimum the ready agent misses: the caller waits, and that step's line says the value is too low.
- Overflow: after the timer the caller moves once per tick, and the wait timer starts over on the new queue.
- Ring no answer: the agent goes not ready and the caller returns to the queue. Another ready agent can take the caller on the same tick.
- Wrap-up: the agent is not selected until wrap-up ends.
- A missing queue id throws. The four scripts do not hit that.

## Threat sketch

There is no sign-in. The page does not load remote config. The log is the record of each decision. Invented names only, and the built page cannot open a connection. The play loop stops at the last tick. There are no accounts and no backend.

## Trade-off

Frames are computed before the first click. The screen and the tests share one result. A live clock would be harder to pin to a seed.

## Not in this version

Two people who both match the widest precision step. The current precision script has one matching person on the last step.

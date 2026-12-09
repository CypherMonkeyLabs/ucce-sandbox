LAB · UCCE Sandbox is a teaching simulator for contact-center routing.

**Live demo:** https://cyphermonkeylabs.github.io/ucce-sandbox/  
**Source:** https://github.com/CypherMonkeyLabs/ucce-sandbox  
**License:** MIT


It pairs with the free UC campus at https://github.com/CypherMonkeyLabs/uc-lab-free-university-mesmerizing. That campus teaches the same path in lessons, quizzes, and still pictures. This folder is the clock you can play, step, and reset. It is a teaching lab. It is not a Cisco product and it is not production routing.

Nothing here places a real call. Names are invented. The page does not call the network.

## What you are looking at

A caller already has a dialed number, a call type, and a script. The script queues to a skill group. The clock then does four things the campus pictures do not run:

1. Basic route. Two people are ready. The caller goes to whoever has been ready longer.
2. Queue and overflow. Nobody is ready, so the caller waits. After the timer, the caller moves to another queue.
3. Ring no answer. The first person does not pick up. That person goes not ready, and the caller is offered again.
4. Priority caller. A normal caller is already waiting. A priority caller arrives later and is served first.
5. Precision queue. The caller widens through three attribute steps. A ready person with too low a value waits until a later step accepts them.
6. Ready, still waiting. A person shows ready in another skill group. The log says why they are not chosen.
7. Self-service exit. The caller starts in voice treatment, then leaves it and enters the queue.

Each decision is one line in the explanation log.

## Run

From this folder:

```
npm install
npm test
npm run build
npm run preview
```

Open the preview address the last command prints. It is on this machine only.

`npm run check` runs the tests, the build, and a local browser open that fails if the bundle calls another host.

## Ninety-second demo

0:00 Read the banner. This is a teaching lab, not a Cisco product, not production routing. Point at the path: dialed number, call type, script, skill group, queue, agent.

0:15 Choose Basic route. Press Step until River Finch is with Ada Lin. The log says Ada had been ready longer than Ben Ortiz.

0:35 Choose Queue and overflow. Press Play. Wren Patel waits on Cedar Orders, then the log shows the move to Help desk and Dee Okonkwo answers. Queue treatment was not an agent ringing.

0:55 Choose Ring no answer. Step until Cam Ibarra does not answer and Nile Cho goes to Dee Okonkwo. Cam is not ready.

1:15 Choose Priority caller. Step to tick 4. Sage Holt is served while Quinn Moss, who arrived first, is still waiting.

If you have another half minute, open Precision queue and step to tick 4. Fern Adler waits through three steps, then Nia Shah matches. Open Ready, still waiting, and read the line that names Ada Lin's other skill group. Open Self-service exit and step to tick 3, when Lark Nguyen leaves voice treatment.

## Campus credit

Short campus passages, with the file they came from, are in `CAMPUS.md`.

## Credits

Inspired by Andrej Karpathy; built with Grok Bot. Published by CypherMonkey Labs under the MIT license.

# Campus examples used here

LAB. Credit: CypherMonkey Labs, free UC and contact-center campus (580 sections).

https://github.com/CypherMonkeyLabs/uc-lab-free-university-mesmerizing

Checked Dec 9, 2026 (AZ), commit `4b992b848cd287761df7b670b390beb20a6a3948`.

These are short passages from that campus, copied so this sandbox can use the same words. They are that campus's own teaching lines. They are not a vendor manual. The Cisco link lists, diagrams, and pictures in that repo were not copied. The Five9 and NICE sections were not copied.

## Chapter C04, `campus/assets/curriculum/sections/hub-icm-ucce.js`

- "Rehearse three branches: self-service completion, queued-to-agent, and controlled failure/overflow."
- "Trace a routed contact from ingress through network VRU, routing logic, queue, peripheral and agent."
- "Routing core: Router decision, scripts, services, skill groups and precision routing."
- "Agent desktop: Finesse state, dialog events, wrap-up and reconnect behavior."
- "A call hears queue music forever while agents are Ready." The campus answer is to prove router eligibility and agent-state sync for that call type and skill target before changing staffing or scripts.
- "The script queues or treats. A skill-group rename breaks the historical report even when calls still connect."

## UCCE flow, `flagship/flows/ucce.html`

- "The dialed number selects a call type. The call type is the report bucket and the script."
- "ICM matches the dialed number to a call type, then a script."
- "Treatment stays on CVP and VVB until the script selects an agent."
- "The agent desktop shows Reserved, then the phone must actually ring."
- "Reserved with a silent phone is a device or CTI problem, not proof that the queue is empty."
- "A skill group is not a substitute bucket."

## Practice bank, `campus/assets/curriculum/sections/qb-ucce.js`

- "Scripts select skill groups, play prompts, queue, RONA."
- "Skill group: Agent skill bucket for queue targeting."
- "Agents login to skill groups; scripts queue to them."

## Room note, `downloads/rooms/ucce-path.md`

- "The caller hears queue music, so CVP treatment works. No agent is offered the call. Look at skill group staffing and the script's queue node before you restart the gateway."

## Sheet, `downloads/sheets/ucce.md`

- "Ingress, script, queue, and agent are different stages."
- "Queue audio is not an agent ringing."

## What this sandbox steps, and what it leaves

| Campus idea | Where this lab steps it |
| --- | --- |
| Dialed number, call type, script, skill group, queue, agent | The path on the first screen. The four scripts start after the call type has already chosen the script. |
| Queued to an agent, skill group as the agent bucket | Basic route. Longest available inside Harbor Billing. |
| Queue treatment, then controlled overflow | Queue and overflow. Cedar Orders waits, then Help desk. |
| Reserved, then the phone rings, then RONA | Ring no answer. This lab keeps four agent states and shows the ring as Ringing. |
| A later priority caller before an earlier normal caller | Priority caller. The practice bank does not walk this. |
| Self-service that never reaches an agent | Self-service exit. Lark Nguyen stays in voice treatment, then the script places them in the queue. |
| Agents show Ready and the caller is still not offered | Ready, still waiting. Ada Lin is ready in another skill group. The precision queue does the same with a low attribute: Nia Shah is ready, and the first two steps say the value is too low. |

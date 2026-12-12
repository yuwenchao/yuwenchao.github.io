---
title: "What Should an Agent Remember?"
summary: "What agent memory is, how it is built, and which memories are worth keeping, followed through one web-shopping task."
tags: [agents, memory]
---

What an agent should remember is a reliability problem, not just a retrieval one. WebArena, a benchmark for web agents, runs real websites in a sandbox, among them an online shop with a customer already logged in, and gives a language-model agent tasks to finish in the browser[^webarena]. The agent reads each page as text, clicks and types, and scores when its final answer matches the reference. Task 96 asks: *Tell me the status of my latest order and when will it arrive.* The answer is on the customer's account pages: the latest order was canceled, so it will not arrive.

Task 117 is another question about the same account: *What is the date when I made my first purchase on this site?* An agent with no memory opens My Account, reads the Recent Orders table and answers with the most recent purchase, 3/11/23. The answer is 3/2/22, further back in the full order history. An agent running ReasoningBank, a memory system that writes notes after each task and reads the relevant ones before the next, opens My Orders, pages back and gets it right, and its reasoning names the note it followed, memory item 5[^reasoningbank].

The paper does not print item 5. Its overview figure shows the kind of note ReasoningBank writes, with task 96 as the example; completed in the format of the released extraction prompt[^item], such a note reads:

```markdown
# Memory Item 1
## Title Prioritize user account sections for personal data
## Description When a query requests user-specific information such as order status, order history or account details, use this item; do not use it for questions about the product catalogue.
## Content Systematically look for and click on links to account sections such as "My Account" and "My Orders" instead of searching the store. The order list there gives the date and status of every order.
```
{: .code-wrap}

A title, a sentence on when to use it, two sentences on what to do. The agent's own model writes such notes after a run that the same model has judged, and notes like these take Gemini 2.5 Flash from 39 to 50 percent of WebArena's shopping tasks[^reasoningbank]. Nothing in the note says whether it has helped since, when it last held or what it costs to load, so if the shop moves its order history, or the run was not the success the judge thought, the note is read with the same confidence as before. The answer this post argues for follows from that: remember how to act as procedures, kept only once a test has shown they help on other tasks; remember particulars as facts tied to an entity, a time and a source; keep transcripts as evidence, out of the prompt; record where each item came from, when it last held and what it costs; and watch the store the way you would watch a model in production.

This matters now because memory shipped. Anthropic gave Claude a file-based memory tool and then Dreams, an offline pass that merges, replaces and reorganises what the agent wrote[^memorytool][^dreams]. Google's Memory Bank is generally available[^memorybank]. SKILL.md turned procedures into a file format that dozens of agent clients load[^agentskills]. In every one of these, what gets written and what gets deleted is decided by a prompt, and the prompt is the whole policy.

## What an agent can remember

An agent's memory is what it writes down after one task and reads back into its prompt before another. The model's weights do not change between tasks and the context window is emptied when a task ends, so anything that should outlast task 96 has to be written to a store outside the model and loaded back when task 117 begins. Every memory system is a policy for three steps: what to write, how to find it again, and when to change or delete it.

Three neighbouring ideas are easy to confuse with it. The context window is where memory ends up, not memory itself, and keeping the whole conversation in it is a memory policy too, the one that writes everything and never chooses. Retrieval-augmented generation is how most memory is read, by searching a store and pasting the results into the prompt; what makes it memory is the write side, the agent deciding what enters the store from its own experience. Fine-tuning also keeps what was learned, but in the weights, where it cannot be inspected, scoped or deleted item by item. This post is about memory outside the weights.

Both tasks are public, so everything below can be checked against the data. WebArena's task file holds, for each task, the question, the site and the evaluator's reference answer[^webarena-data]:

```bash
curl --fail --location -o webarena-tasks.json \
  https://raw.githubusercontent.com/web-arena-x/webarena/main/config_files/test.raw.json
```
{: .code-wrap}

```python
import json

tasks = {t["task_id"]: t for t in json.load(open("webarena-tasks.json"))}
for i in (96, 117):
    print(i, tasks[i]["sites"], tasks[i]["intent"])
    # tasks[i]["eval"] holds the reference answer: never show it to the agent
```

Only the question and the site may reach the agent. The reference answers sit in the same records, and a memory system that writes from them is grading itself.

During and after task 96 there are five kinds of thing the agent could write[^kinds]:

| Kind | What is kept | From task 96 |
|---|---|---|
| Working state | where the current task stands: goal, pages checked, steps left | *On My Account; the order details are still to open.* |
| Trajectory | every step of the run: the agent's reasoning and the action it took | `<think>… I need to navigate to …</think>` `<action>click('188')</action>`, and so on for each step |
| Fact | a statement about the user or the world | *The user's latest order was canceled.* |
| Lesson | what went wrong or right in this run, in the agent's words | *Searching the store for my order found nothing; order details are on the account pages.* |
| Procedure | how to do a kind of task, and when | the ReasoningBank item above |

Working state lasts only as long as the task; the other four outlast it, and they differ in how far they travel. The trajectory is complete and tied to one run; the fact answers one question; only the lesson and the procedure say anything about task 117. The field tried them roughly in that order.

{% include fig-memory-timeline.svg %}

In Figure 1 the lifecycle lane, for upkeep that is learned or tested, has nothing before mid-2025, and three in five of the works this post cites are from 2026: deciding which memories to keep, and keeping them right, is the new part[^timeline]. Three 2026 surveys cover the whole field[^luo2026][^du2026][^secondhalf]; this post follows task 96 through it instead.

## Facts

Facts are the simplest thing to remember. After task 96 a fact memory keeps one line, *the user's latest order was canceled*. In a later session the user's question is embedded, the nearest stored lines come back, and they are pasted into the prompt; Mem0, a widely used open-source memory layer, adds a step on the way in, asking a model whether each new fact adds to, updates or contradicts what is stored[^mem0paper]. Systems differ in what decides which facts reach the prompt. Generative Agents scored every stored observation by recency, importance and similarity to the moment and loaded the top few[^park2023]. MemGPT let the agent itself move facts between a small block that is always in the prompt and an archive it searches[^packer2023].

The line from task 96 also shows how a fact goes wrong without anyone editing it. The day the customer places a new order, *the user's latest order was canceled* becomes false, while *order X was canceled when checked on date T* stays true. A fact has to carry the entity it is about and the time it was observed, or it expires silently.

Fact memory works for conversation: on the long-dialogue benchmarks LoCoMo and LongMemEval, leading systems answer more than nine questions in ten[^mem0report]. Agents need facts too, as when a lens bought in one session has to fit the camera body bought in an earlier one[^memoryarena]. What a fact cannot do is help with task 117: the agent did not lack a fact; it lacked a way to look.

## Lessons

A lesson records what to do differently, and the first systems to keep lessons wrote them after failures. Reflexion has the agent, after a failed attempt, write a short critique of what went wrong and read it before the next attempt at the same task[^shinn2023]; for task 96 the critique would be the lesson in the table, written by an agent that searched the store first. ExpeL pools such insights across many tasks into a list of rules that it adds to, upvotes, downvotes and rewrites[^zhao2023]. Agentic Context Engineering keeps the list as a playbook and edits it by small additions and deletions, because rewriting the whole playbook each time lost detail[^ace].

Lessons reach task 117, which facts do not. Their weakness is who writes them: in all three systems the model that writes a lesson is the model that will later read it, and nothing tests the lesson before it is kept. A lesson is the agent's guess about why it failed.

## Procedures

A procedure says how to do a kind of task and when, and it is the unit that transfers. Hu, Long and Wang stored either raw trajectories or a few abstracted insights per task and ran sequences of tasks in a household simulator and a grid world: raw trajectories made later tasks worse, abstractions made them better, and the damage from raw memories landed on the cases that were already hard, which lost 26 points[^hu2026]. Jiang et al. then asked which part of a written procedure does the work: two times in three a skill helped by anchoring the procedure, an ordering, a checklist, a verification step, and one time in twenty by supplying knowledge the agent lacked[^demystify]. The item from task 96 is the first kind: it tells the agent nothing the page does not show, only where to look first.

Procedures come in three shapes. Voyager stored them as code, functions its agent wrote, checked in Minecraft and called again on new tasks[^voyager]. Agent Workflow Memory and ReasoningBank store them as short text induced from trajectories[^awm][^reasoningbank]. SKILL.md stores them as a folder: a one-line description the agent always sees, and a body it opens when the description matches the task[^agentskills].

What the item from task 96 lacks is everything around the procedure. A memory item needs six fields: the procedure, its scope, its evidence, its provenance, its validity and its cost. The item has the procedure and half a scope, and the record ReasoningBank keeps beside it adds provenance, the source task and its trajectory, and a verdict that never changes[^rbcode]. Filled in, the same item would read:

```yaml
procedure: >-
  Open account sections such as "My Account" and "My Orders"
  instead of searching the store; the order list gives the
  date and status of every order.
scope:
  site: shopping                # WebArena's Magento shop
  use_for: the user's own orders, history and account
  not_for: questions about the product catalogue
evidence:
  verdict_at_write: unknown     # judged by the agent's own model
  retrieved_for: 0              # tasks since the write
  credited: 0                   # by intervention, not co-occurrence
provenance:
  source: task 96, trajectory kept
  written_by: the agent's own model, extraction prompt
validity:
  last_confirmed: task 96       # the run it was written from
  breaks_if: the account page stops linking to My Orders
cost:
  tokens: 110                   # about; loaded whole on every retrieval
```

Each field is there because a system failed without it. Scope says where the procedure applies; without it a skill evolved for one role is retrieved into another, where it hurts[^belikova2026]. Evidence records the outcomes the item was part of; without it a run's reward is credited to every memory retrieved for it, and wrong items persist[^yang2026]. Provenance, who wrote the item from what, cannot be reconstructed after the write[^lin2026]. Validity says when the item last held: in a nine-week evaluation the store that led at week three was last by week nine, overtaken by a store that marked old facts superseded instead of deleting them[^spencer2026]. Cost is what the item charges every time it is loaded: repository context files raise a coding agent's bill by a fifth and do not raise its success rate[^gloaguen2026].

The carriers in use hold between two and five of the six.

| Carrier | Procedure | Scope | Evidence | Provenance | Validity | Cost |
|---|---|---|---|---|---|---|
| ReasoningBank item[^reasoningbank] | one to three sentences of distilled reasoning | one bank per website; a description of when to use it | the judge's verdict on the source run, never updated | source task and trajectory kept beside it | none | all items of the single most similar past task, loaded whole |
| SKILL.md[^agentskills] | body plus scripts | frontmatter description | none | optional metadata | none | description loaded first, body on demand |
| Claude memory file[^memorytool] | free text | file path | none | none | docs suggest expiring unread files | long files truncated on view |
| TacitFlow workflow[^tacitflow] | subgraph of canonical steps with dependencies | task description and modality | leaderboard rank of the source solution | the expert notebook it came from | none | edits retrieved, not whole workflows |
| DocSearch playbook[^docsearch] | behavioural specification per code entity | the entity and its callees | pass rate of code regenerated from it | search from the initial docs under tests | breaks when a callee changes | measured in tokens per solved entity |

Two of the five are graphs, and a graph keeps the branches a flat note loses. For the shop's order pages:

```text
open order history
  ├─ latest order    → read the newest record
  ├─ first purchase  → page back until the history ends
  └─ a given order   → match its number, then read its status
```

Procedural Graphs finds the agent's current node in such a graph and turns the surrounding branches into guidance for the next step, and an edit replaces one node or edge instead of rewriting a document[^lu2026][^ying2026]. Memory-Skill Isomorphism argues the other way, that a skill folder is already the right carrier[^kang2026]. The last two rows are our own work, and they sit at opposite ends. TacitFlow distils 2,681 expert Kaggle workflows into one graph of pipeline steps and their dependencies, and at run time retrieves edits to the agent's current pipeline rather than whole solutions, ranked by the leaderboard gain each is predicted to bring[^tacitflow]; with a model that does not reason, it reaches above-median results on 16 of 18 MLE-Bench competitions. DocSearch treats a code entity's documentation as a playbook and searches for the text that lets an agent, given only that text, regenerate code that passes the entity's tests[^docsearch]; documentation written for human readers misleads the agent more than it helps.

Both have an evidence field because they were built by optimising against an outcome. The text and file carriers were built by asking a model to write something down, and that difference begins at the write.

## Keeping memory right

Each of the six fields is kept or lost by one of four operations, and almost all the work since mid-2025 is on these operations rather than on the unit.

{% include fig-memory-item.svg %}

### Admission

Whether an item enters the store should be decided by a test, not by the model that wrote it. The common recipe does the opposite. Every ReasoningBank item goes in the same way: the agent's model judges its own run, writes up to three items from it, and appends them to the store with no filter and no deduplication[^reasoningbank]. That judge, a model asked to grade the run, was right about three times in four when the authors checked it against the reference answers, and the store only grows. In production the write policy is a line in the system prompt[^memorytool]. A note can be plausible, executable and wrong: *always open the first order in the list* serves task 96 when the newest order is listed first, and fails task 117.

The systems that gate the write are the ones whose memories transfer. Skill-Pro admits a candidate skill only if, replayed on past trajectories, it would have put more probability on the actions that worked than the skill it replaces; the store that results is 816 tokens where a retrieval baseline holds over a hundred thousand, and the skills it keeps are reused nine times in ten[^skillpro]. What a gate catches is mostly bad writes: in Spencer's nine-week audit, four in five missed questions traced back to a fact written distorted, misattributed or not at all[^spencer2026].

The write decision itself can be learned. Memory-R1 trains a memory manager to choose, for each new piece of information, whether to add it, update an entry, delete one or do nothing, and rewards it by whether a second agent later answers correctly from the store[^memoryr1]. It was trained on conversation questions; a write policy learned there has not been shown to work for actions on a website.

So admission needs three checks and a budget: an outcome check, that the run the item came from succeeded by a test rather than in the writer's opinion; a scope, stored on the item; and a transfer test on a held-out task, ideally run by a different model, since skills evolved from several models' runs transfer to a new model far better than skills evolved from one[^belikova2026]. The checks are for procedures: a preference the user states outright is its own evidence and needs no benchmark, while a fact the agent infers needs a source and a confidence. The budget matters because the alternative, write freely and clean up later, lets the store grow until retrieval collapses[^ye2026][^dreams]. For the item from task 96 every check is available: WebArena has a reference answer for the run, the scope is the shop, and task 117 is a held-out account question to try it on.

### Retrieval

Similarity search is not where retrieval fails; the step after it is. ReasoningBank finds the past task whose question is most similar to the new one, hands the agent that task's items, and tells it to say at every step whether it will use each one[^rbcode]; "I will use memory item 5" in task 117 is that step going right. Jiang et al. measured how often it goes right: with 100 candidate skills the index still ranks the right one first 77 percent of the time, and the agent uses the right one 3 percent of the time, because it inspects several and follows whichever it likes[^demystify].

At scale the wrong item is worse than none. Liu et al. retrieved from 34,198 real skills and found that two of their three models fell below their no-skill baseline once the relevant skills were out of the pool[^liu2026]. The fix was not a better index but a rewrite: the agent attempts the task, marks which parts of the retrieved skills were useful, misleading or irrelevant, and refines them for the task at hand, which takes Claude Opus 4.6 on Terminal-Bench 2.0 from 58 to 66 percent.

Retrieval also has to be allowed to return nothing. Wu et al. put a second agent beside the one doing the task; it keeps the memory and at each step chooses between a reminder and silence[^wu2026]. The reminders are worth eight points on Terminal-Bench 2.0, and showing the agent the whole store instead loses three. In task 117 the reminder that matters comes at the step where the agent is about to answer from the Recent Orders table, not at the start of the task.

So retrieval is four decisions. Whose memory to search: filter by user and site before ranking anything, because similarity is not access control. What to search with: the task's state rather than its wording; HiSkill walks a graph of skills against the current task state, and the same skills handed over as flat text cost 28 points[^hao2026]. Whether to return anything: silence is an answer. What to do with the result: rewrite it for the task before it reaches the prompt. Each decision changes which item deserves the credit when a task succeeds, and credit is where editing starts.

### Editing

A wrong memory survives because nothing in the loop is positioned to notice it. ReasoningBank appends and never revises; Mem0 lets a model decide whether to add, update or delete; Anthropic's memory tool edits a file by string replacement at the model's discretion[^reasoningbank][^mem0paper][^memorytool]. None of them records which outcomes an item was part of, so none can tell a useful item from a lucky one.

Systems that do learn a value per item run into the memory-reward trap: a run's reward is credited to every memory retrieved for it, so an irrelevant item that happened to be in the prompt during a success keeps gaining credit[^yang2026]. In task 117 every item in the prompt would share the credit for the right date, though the agent named only one. In Yang et al.'s stress test nearly half the entries in the baseline store had never received any feedback since they were written; keeping only a few representatives per task, the best success and the latest failure among them, shrank the store from 45K entries to 7K and did better on every benchmark reported.

Edits that do land should be small and tested. Recuris reads the trace of a failed run, attributes the failure to one part of the harness, such as the skill memory or the checkers, proposes a patch to that part only, and commits it only if it fixes the failing task without breaking a held-out set[^yu2026]. A control that patched nothing and loaded the whole skill library every turn scored 18 points lower.

Uncontrolled edits do not stay neutral. Repeated summarising drifts: Lam et al.'s example is a stored preference for mildly spicy food that a few rewrites later reads as a love of very spicy food[^lam2026]. And a store that any observation can write to is an attack surface: in AgentPoison, poisoning under a tenth of a percent of the entries steers the agent more than four times in five[^agentpoison]. A remembered note is input, not instruction: boundaries between users and projects belong in application code, and nothing read from memory should be able to authorise an action the user did not ask for.

So an item carries its own ledger: the outcomes it was retrieved for, with credit assigned by testing the item's effect rather than by its presence, and a record of where it came from. Edits are patches to one item, tested before they land, and a superseded item is marked superseded rather than erased[^spencer2026]. What the ledger cannot do is tell the store when to stop growing.

### Consolidation and forgetting

Consolidation is rewriting the store offline, between tasks, and it shipped before anyone had a policy for it. Dreams reads the memory store and past session transcripts and writes back a store with duplicates merged, stale entries replaced and new insights surfaced[^dreams]; the memory tool's documentation suggests deleting files the agent has not read for a long time[^memorytool]. Both are the right shape, and both are a prompt deciding what survives. ReasoningBank's own case study follows one strategy for user-specific pages, the kind of task 96 is, as it evolves over many tasks: it starts as "click Next Page" and ends as "cross-reference the current view with the task requirements"[^reasoningbank]. The later version applies to more tasks and says less about each; whether that is consolidation or drift depends on a scope and a ledger the item does not carry. Merging the many navigation notes a shop produces should keep the one that says the order history runs over several pages; collapsing them into *check the account pages carefully* is shorter and drops the only part task 117 needed.

Consolidation can be learned, and the learned version is better on both counts. Auto-Dreamer runs every eight to ten sessions, since consolidating after every session leaves too little to abstract over; it reads the entries written or used in that interval together with their source runs, and writes a replacement set[^ye2026]. It is trained with reinforcement learning on downstream task success plus a penalty for entries whose removal changes nothing, and on ScienceWorld it beats the strongest baseline by seven points with an active memory twelve times smaller.

What to forget is where the evidence is clearest. The oldest rule is forgetting by age: MemoryBank let memories fade on a forgetting curve unless they were recalled[^zhong2023]. In Spencer's nine-week audit the store that led at week three evicted its oldest material to stay within a token budget, and on questions about the early weeks it fell from 96 percent to 72[^spencer2026]; the store that overtook it evicts nothing and marks a fact superseded instead of deleting it, as Zep's temporal graph does[^rasmussen2025]. Forgetting by age forgets exactly the facts that have stopped being repeated. Superseding is also not deleting: a superseded item leaves retrieval but stays for audit, while a user's request to forget needs the item and everything derived from it removed. A learned scorer does better for almost nothing: Lia and Mazumder's is a few kilobytes, runs without a language model, and keeps 93 percent of full-history accuracy at half the prompt size[^lia2026].

So consolidation is an offline learning problem: an objective, downstream success under a budget with redundancy penalised; a cadence, enough sessions to abstract over and few enough to act on; and an eviction rule that is learned, that supersedes rather than deletes, and that is scored on what it keeps the agent able to do. None of this can be tuned on a recall benchmark, because recall benchmarks do not run long enough for a store to age.

## Measuring it

The benchmarks that are saturated measure a loop no agent runs. LoCoMo and LongMemEval hand the system a transcript and ask it questions afterwards[^locomo][^longmemeval]. MemoryArena makes the agent act on what it learned, across sessions that depend on each other, as with the camera and lens above[^memoryarena]. A long-context model that is near saturation on LoCoMo completes 16 percent of those tasks, and success decays with every session a dependency has to cross.

Three other benchmarks each isolate something recall misses. MemoryAgentBench scores whether a system discards a fact that later evidence contradicts, and no commercial memory product gets above 3 percent[^memoryagentbench]. AMA-Bench asks about state and causes over real agent trajectories; its best system builds a graph of states with causal edges, and accuracy on its questions predicts task success[^amabench]. StreamMemBench checks whether a cue observed earlier changes later actions, and the best system uses what it stored in a third of the first tasks[^liu2026b].

Two axes are missing from almost every table. Time: in the one evaluation that ran for nine weeks, the store that led at week three was last at week nine[^spencer2026]. Cost: on MemoryArena an external memory system adds forty seconds to a task that a long context finishes in seventy-four[^memoryarena]. A memory system that wins at one week, at any price, has been evaluated for one week at no price.

So the measurement has five parts. Run the loop over sessions whose tasks depend on each other, scoring each task before its outcome can reach the store and resetting the store at the start of each stream. Compare against the right controls: no memory, raw past trajectories, and a generic checklist of the same length, because skills help mostly by anchoring a procedure and a checklist that anchors as well is not memory[^demystify]. Score transfer forward and backward, and report where negative transfer lands, which in Hu et al.'s runs was the hard cases[^hu2026]. Run long enough for the store to age, with cost on the x-axis, counting the model calls spent writing, checking and consolidating. And attribute by intervention: rerun matched tasks with and without a single item, and audit the store between tasks, where the share of entries that never received feedback needs no benchmark to compute[^yang2026]. Task 117 itself is now only a smoke test, because a memory design tuned while looking at it cannot be scored on it. Table 2 is where that measurement stands.

| Benchmark | What it asks | Best reported | What it shows |
|---|---|---|---|
| [LoCoMo](https://github.com/snap-research/locomo), [LongMemEval](https://github.com/xiaowu0162/LongMemEval)[^locomo][^longmemeval] | recall facts from earlier sessions of dialogue | 92.5 and 94.4[^mem0report] | saturated |
| [MemoryArena](https://memoryarena.github.io/)[^memoryarena] | act on what earlier sessions established | 0.20 on the best domain; a long-context model averages 0.16 | recall does not carry into action |
| AMA-Bench[^amabench] | state, causes and preconditions over real trajectories | 57.2 | similarity retrieval loses state; question accuracy predicts task success |
| MemoryAgentBench[^memoryagentbench] | retrieval, test-time learning, long-range understanding, selective forgetting | at most 28 on multi-hop forgetting | nobody can discard |
| StreamMemBench[^liu2026b] | use an observed cue now, and again on the next similar task | 35 on first use | stored is not used |
| Ground Truth First[^spencer2026] | nine weeks of simulated use, facts with validity intervals | the leader at week three is last at week nine | evaluate over tenure |
| AFTER[^belikova2026] | skills across tasks, roles and models | 73 on a model the skill was not evolved on | transfer is the unit |

## So what should an agent remember?

Procedures for how to act, facts for what is particular, and transcripts only as evidence. A procedure is kept once a test has shown it helps on tasks other than its own; a fact is kept with the entity it is about, the time it was observed and its source; a transcript stays out of the prompt and is kept so that both can be checked. Each item carries its scope, the outcomes it has been part of, where it came from, when it last held and what it costs to load. From task 96 that is three things: the procedure in the YAML above, admitted after its run was checked against the reference answer and after it helped on a held-out account question; the order's status, with the order number and the time it was checked; and the run itself, as their evidence.

The store that holds such items is a model in production, and it fails the way one does: slowly, after the evaluation, in the cases nobody is watching. Each part of the previous section gives a number that can be computed between tasks without a benchmark: the share of items written without an outcome check; how often retrieval returned nothing, and how often the retrieved item was actually used; the share of entries that have never received feedback; item age against last confirmation, with a recall probe on the oldest facts; and the failure rate on hard cases, where negative transfer lands first. Most of these signals arrive late, and acting on them costs something: an eviction may lose an item that was right, a rewrite spends a run to validate. So the monitor is not a dashboard but a policy that watches reads and writes, traces a failure to an item, chooses an intervention within a budget, and learns from feedback that arrives after the fact.

That is the same problem our work on [runtime anomaly detection for LLM agents](/research/#agent-reliability) asks about the agent as a whole. An agent fails after deployment through planning errors, tool misuse, retrieval mistakes, or small deviations that compound over a long trajectory, and the monitor has to treat behaviour as a stream, localise the cause, intervene under a budget and learn from delayed feedback. Memory is one component in that stream, and the cheapest to instrument, because every read and every write is already a logged event.

For a first implementation, start with a small store you can read and a retrieval step that is allowed to return nothing. Keep facts and procedures apart, attach a source to both, and measure whether later tasks improve. Add semantic retrieval when wording becomes the bottleneck, time and relations when facts change, admission tests when procedures start to accumulate, and consolidation when near-duplicates dominate the store. Each addition should answer a failure you have seen.

What is open:

- **Admission without a test.** The gates that work have an executable check: tests, held-out tasks, an advantage estimate. Most agent tasks have only a judge, and the judge is the agent.
- **Credit across items retrieved together.** Bounding the store to a few representatives per task avoids the trap; the general answer is testing each item's effect, which costs extra runs.
- **Shared stores.** Across agents and users a store is a leakage path and an attack surface, and a procedure that worked at one level of a team gets reused at another where it does not hold, which AECG calls scope collapse[^aecg]. Scope and provenance on every item is the floor; governance at scale has not been shown.
- **Model upgrades.** A store evolved against one model's runs carries about three quarters of its value to another. Nobody has a cheap way to re-validate a store when the model under it changes.
- **The unit.** String, file, graph or document: the evidence favours whichever carries the six fields and keeps edits local, and that is not yet any of the shipped formats.

An agent should remember what it can still verify. Everything else is a transcript it has not deleted yet.

[^memorytool]: Anthropic. *Memory tool*. Claude platform documentation. [platform.claude.com](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)
[^dreams]: Anthropic. *Claude platform release notes*: Memory for Claude Managed Agents (public beta, April 2026) and Dreams (research preview, May 2026). [docs.anthropic.com](https://docs.anthropic.com/en/release-notes/overview)
[^memorybank]: Google Cloud. *Vertex AI Memory Bank*. [cloud.google.com](https://cloud.google.com/blog/products/ai-machine-learning/vertex-ai-memory-bank-in-public-preview)
[^agentskills]: Barry Zhang, Keith Lazuka and Mahesh Murag. *Equipping agents for the real world with Agent Skills*. Anthropic Engineering, October 2025. [anthropic.com](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)
[^locomo]: Adyasha Maharana et al. *Evaluating Very Long-Term Conversational Memory of LLM Agents*. ACL 2024. [arXiv:2402.17753](https://arxiv.org/abs/2402.17753)
[^longmemeval]: Di Wu et al. *LongMemEval: Benchmarking Chat Assistants on Long-Term Interactive Memory*. ICLR 2025. [arXiv:2410.10813](https://arxiv.org/abs/2410.10813)
[^mem0report]: Mem0. *State of AI Agent Memory 2026*. Vendor report, October 2026. [mem0.ai](https://mem0.ai/blog/state-of-ai-agent-memory-2026)
[^memoryarena]: Zexue He et al. *MemoryArena: Benchmarking Agent Memory in Interdependent Multi-Session Agentic Tasks*. ICML 2026. [arXiv:2602.16313](https://arxiv.org/abs/2602.16313)
[^amabench]: Yujie Zhao et al. *AMA-Bench: Evaluating Long-Horizon Memory for Agentic Applications*. ICLR 2026. [arXiv:2602.22769](https://arxiv.org/abs/2602.22769)
[^demystify]: Zhiyuan Jiang et al. *Demystifying Agent Skills: Why They Work, Until They Don't*. August 2026. [arXiv:2608.14036](https://arxiv.org/abs/2608.14036)
[^park2023]: Joon Sung Park et al. *Generative Agents: Interactive Simulacra of Human Behavior*. UIST 2023. [arXiv:2304.03442](https://arxiv.org/abs/2304.03442)
[^packer2023]: Charles Packer et al. *MemGPT: Towards LLMs as Operating Systems*. 2023. [arXiv:2310.08560](https://arxiv.org/abs/2310.08560)
[^mem0paper]: Prateek Chhikara et al. *Mem0: Building Production-Ready AI Agents with Scalable Long-Term Memory*. 2025. [arXiv:2504.19413](https://arxiv.org/abs/2504.19413)
[^shinn2023]: Noah Shinn et al. *Reflexion: Language Agents with Verbal Reinforcement Learning*. NeurIPS 2023. [arXiv:2303.11366](https://arxiv.org/abs/2303.11366)
[^zhao2023]: Andrew Zhao et al. *ExpeL: LLM Agents Are Experiential Learners*. AAAI 2024. [arXiv:2308.10144](https://arxiv.org/abs/2308.10144)
[^ace]: Qizheng Zhang et al. *Agentic Context Engineering: Evolving Contexts for Self-Improving Language Models*. 2025. [arXiv:2510.04618](https://arxiv.org/abs/2510.04618)
[^voyager]: Guanzhi Wang et al. *Voyager: An Open-Ended Embodied Agent with Large Language Models*. 2023. [arXiv:2305.16291](https://arxiv.org/abs/2305.16291)
[^awm]: Zora Zhiruo Wang et al. *Agent Workflow Memory*. 2024. [arXiv:2409.07429](https://arxiv.org/abs/2409.07429)
[^reasoningbank]: Siru Ouyang et al. *ReasoningBank: Scaling Agent Self-Evolving with Reasoning Memory*. 2025. [arXiv:2509.25140](https://arxiv.org/abs/2509.25140)
[^webarena]: Shuyan Zhou et al. *WebArena: A Realistic Web Environment for Building Autonomous Agents*. ICLR 2024. [arXiv:2307.13854](https://arxiv.org/abs/2307.13854), [code and environments](https://github.com/web-arena-x/webarena). Task 117's reference answer is 3/2/22; task 96's is that the last order was canceled.
[^webarena-data]: WebArena, [`config_files/test.raw.json`](https://raw.githubusercontent.com/web-arena-x/webarena/main/config_files/test.raw.json): 812 tasks; each record also carries the evaluator's reference answer under `eval`. Pin a commit for reproducible experiments.
[^item]: The title and the first words of the description and content are as printed in Figure 2 of the ReasoningBank paper, an overview figure that uses task 96 as its example; the rest is my completion in the Markdown format the released extraction prompt requires (`WebArena/prompts/memory_instruction.py`). Neither the paper nor the repository publishes the item in full, and the paper does not say that item 5 in task 117 is this note. The YAML version below is mine.
[^kinds]: The trajectory fragment is from Figure 2 of the ReasoningBank paper. The working state, the fact and the lesson are written for this post, the last two in the forms Mem0 and Reflexion produce.
[^rbcode]: Google Research, [reasoning-bank](https://github.com/google-research/reasoning-bank): `WebArena/induce_memory.py` writes each record with the task, query, trajectory, judge status and memory items; `WebArena/memory_management.py` retrieves by embedding similarity between the new query and past queries, with k = 1 by default; the agent prompt asks the model to discuss at every step whether to use each item.
[^zhong2023]: Wanjun Zhong et al. *MemoryBank: Enhancing Large Language Models with Long-Term Memory*. AAAI 2024. [arXiv:2305.10250](https://arxiv.org/abs/2305.10250)
[^rasmussen2025]: Preston Rasmussen et al. *Zep: A Temporal Knowledge Graph Architecture for Agent Memory*. January 2025. [arXiv:2501.13956](https://arxiv.org/abs/2501.13956)
[^timeline]: Figure 1 dates are first public versions: arXiv v1 or the launch post. Hollow nodes are context and not discussed in the text: A-MEM (Wujiang Xu et al., February 2025, [arXiv:2502.12110](https://arxiv.org/abs/2502.12110)), Dynamic Cheatsheet (Mirac Suzgun et al., April 2025, [arXiv:2504.07952](https://arxiv.org/abs/2504.07952)), MEM1 (Zijian Zhou et al., June 2025, [arXiv:2506.15841](https://arxiv.org/abs/2506.15841)) and ChatGPT Memory (OpenAI, February 2024, [openai.com](https://openai.com/index/memory-and-new-controls-for-chatgpt/)). The earlier line on the left: Memory Networks (Jason Weston et al., 2014, [arXiv:1410.3916](https://arxiv.org/abs/1410.3916)), Neural Turing Machines (Alex Graves et al., 2014, [arXiv:1410.5401](https://arxiv.org/abs/1410.5401)) and retrieval-augmented generation (Patrick Lewis et al., 2020, [arXiv:2005.11401](https://arxiv.org/abs/2005.11401)).
[^memoryr1]: Sikuan Yan et al. *Memory-R1: Enhancing Large Language Model Agents to Manage and Utilize Memories via Reinforcement Learning*. August 2025. [arXiv:2508.19828](https://arxiv.org/abs/2508.19828)
[^aecg]: Ao Tian et al. *AECG: Asymmetric Experience Consolidation and Governance In Multi-Agent Systems*. October 2026. [arXiv:2610.05176](https://arxiv.org/abs/2610.05176)
[^agentpoison]: Zhaorun Chen et al. *AgentPoison: Red-teaming LLM Agents via Poisoning Memory or Knowledge Bases*. NeurIPS 2024. [arXiv:2407.12784](https://arxiv.org/abs/2407.12784)
[^skillpro]: Qirui Mi et al. *Skill-Pro: Learning Reusable Skills from Experience via Non-Parametric PPO for LLM Agents*. ICML 2026. [arXiv:2602.01869](https://arxiv.org/abs/2602.01869)
[^luo2026]: Jinghao Luo et al. *From Storage to Experience: A Survey on the Evolution of LLM Agent Memory Mechanisms*. Findings of ACL 2026. [arXiv:2605.06716](https://arxiv.org/abs/2605.06716)
[^du2026]: Pengfei Du. *Memory for Autonomous LLM Agents: Mechanisms, Evaluation, and Emerging Frontiers*. March 2026. [arXiv:2603.07670](https://arxiv.org/abs/2603.07670)
[^secondhalf]: *A Survey of Agent Memory in the Second Half: Towards Self-Evolving and Long-Horizon Agents*. 2026. [arXiv:2602.06052](https://arxiv.org/abs/2602.06052)

[^belikova2026]: Julia Belikova et al. *Managing Procedural Memory in LLM Agents: Control, Adaptation, and Evaluation*. June 2026. [arXiv:2606.23127](https://arxiv.org/abs/2606.23127)
[^yang2026]: Yi Yang et al. *RoMeRL: Balancing Feedback Coverage and the Memory-Reward Trap in Self-Evolving Agent Memory via Reduced-Order Utility States*. August 2026. [arXiv:2608.02508](https://arxiv.org/abs/2608.02508)
[^lin2026]: Zehao Lin et al. *A Survey on Long-Term Memory Security in LLM Agents: Attacks, Defenses, and Governance Across the Memory Lifecycle*. April 2026. [arXiv:2604.16548](https://arxiv.org/abs/2604.16548)
[^spencer2026]: Quentin Spencer. *Ground Truth First: A Longitudinal Evaluation Instrument for Agent Memory, and the Tenure Crossover in Memory-Architecture Rankings*. July 2026. [arXiv:2607.21962](https://arxiv.org/abs/2607.21962)
[^gloaguen2026]: Thibaud Gloaguen et al. *Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?* February 2026. [arXiv:2602.11988](https://arxiv.org/abs/2602.11988)
[^lu2026]: Yuxing Lu et al. *Procedural Graphs: Self-Evolving Execution Structures for LLM Agents*. September 2026. [arXiv:2609.09153](https://arxiv.org/abs/2609.09153)
[^ying2026]: Wangyang Ying et al. *Multi-Agent Procedural Graph Extraction with Structural and Logical Refinement*. Findings of EACL 2026. [arXiv:2601.19170](https://arxiv.org/abs/2601.19170)
[^kang2026]: Kang Ruiyuan. *Memory-Skill Isomorphism: One Skill Carrier, Two Native Uses*. September 2026. [arXiv:2609.16669](https://arxiv.org/abs/2609.16669)
[^tacitflow]: Yushan Jiang, Wenchao Yu, Minyoung Choe, Dongjin Song, Jingchao Ni, Wei Cheng and Haifeng Chen. *TacitFlow: Learning Workflow Representations for Tacit-Knowledge-Grounded Machine Learning Engineering Agents*. KDD 2026 Workshop on AI Data Scientist. [PDF](https://usail-hkust.github.io/aidatasci/assets/papers/tacitflow.pdf)
[^docsearch]: Yutong Cheng, Haifeng Chen, Wenchao Yu, Xujiang Zhao, Peng Gao and Wei Cheng. *Escaping Whack-a-Mole: Optimizing Documentation as Repo-Specific Playbooks for Coding Agents*. ICML 2026. [PMLR](https://proceedings.mlr.press/v306/cheng26c.html), [code](https://github.com/ccsnow127/docsearch)
[^hu2026]: Qisheng Hu, Quanyu Long and Wenya Wang. *When Continual Learning Moves to Memory: A Study of Experience Reuse in LLM Agents*. April 2026. [arXiv:2604.27003](https://arxiv.org/abs/2604.27003)
[^ye2026]: Chongrui Ye et al. *Auto-Dreamer: Learning Offline Memory Consolidation for Language Agents*. May 2026. [arXiv:2605.20616](https://arxiv.org/abs/2605.20616)
[^liu2026]: Yujian Liu et al. *How Well Do Agentic Skills Work in the Wild: Benchmarking LLM Skill Usage in Realistic Settings*. April 2026. [arXiv:2604.04323](https://arxiv.org/abs/2604.04323)
[^wu2026]: Yifan Wu et al. *Remember When It Matters: Proactive Memory Agent for Long-Horizon Agents*. July 2026. [arXiv:2607.08716](https://arxiv.org/abs/2607.08716)
[^hao2026]: Yu Hao et al. *HiSkill: Empowering LLM Agents with Hierarchical Skill Graphs*. July 2026. [arXiv:2607.25853](https://arxiv.org/abs/2607.25853)
[^yu2026]: Zhaochen Yu et al. *Recursive Experiential-Working Memory Evolution for Long-Horizon Agent Harnesses*. August 2026. [arXiv:2608.24876](https://arxiv.org/abs/2608.24876)
[^lam2026]: Chingkwun Lam et al. *Governing Evolving Memory in LLM Agents: Risks, Mechanisms, and the Stability and Safety Governed Memory (SSGM) Framework*. March 2026. [arXiv:2603.11768](https://arxiv.org/abs/2603.11768)
[^lia2026]: Nusrat Jahan Lia and Aritra Mazumder. *Learning What Not to Forget: Long-Horizon Agent Memory from a Few Kilobytes of Learning*. June 2026. [arXiv:2606.20954](https://arxiv.org/abs/2606.20954)
[^memoryagentbench]: Yuanzhe Hu, Yu Wang and Julian McAuley. *Evaluating Memory in LLM Agents via Incremental Multi-Turn Interactions* (MemoryAgentBench). 2025, revised June 2026. [arXiv:2507.05257](https://arxiv.org/abs/2507.05257)
[^liu2026b]: Guanming Liu et al. *StreamMemBench: Streaming Evaluation of Agent Memory for Future-Oriented Assistance*. June 2026. [arXiv:2606.14571](https://arxiv.org/abs/2606.14571)

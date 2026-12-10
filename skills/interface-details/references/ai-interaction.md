# AI interaction

For chat, streaming answers, agents that act, inline completions and AI-proposed edits. Model output is untrusted input to the UI (see `safe-rendering`).

Each rule has an id, what to do, how it fails, how to check it, and its source with the date it was last checked. Most of these rules come from interaction practice rather than a standard; their Source says so.

## Visible states

### `ai-request-states` Every request shows where it is

- Do: Design all six states and show each explicitly: sent → waiting for first output → streaming → done, stopped, or failed. Sent: the user's message appears at once and the composer clears. Waiting: a pending indicator right away; past about a second, say what is happening when you know it (searching, reading 3 files), not a generic "thinking". Done: the result with its actions (copy, retry, feedback). Stopped: the partial output stays, marked as stopped. Failed: the error type with Retry (`ai-named-errors`).
- Fails: One spinner covers waiting, streaming and a silent failure, so the user can't tell a slow answer from a dead one.
- Check: Force each state (throttle the network, stop mid-stream, kill the server) and confirm each looks different.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

### `ai-keep-input` A failed send gives the text back

- Do: When a request fails, the user's text goes back into the composer (or stays retryable in place), and any partial output stays visible.
- Fails: A timeout loses a long prompt the user typed.
- Check: Send with the network off: the text is recoverable in one tap.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

## Stop and cancel

### `ai-no-dead-controls` No control looks ready and does nothing

- Do: While a request runs, the primary button either acts (Stop) or clearly reads as status (disabled, or showing progress). In text chat, Stop takes the place of Send, and Esc triggers it on desktop. In voice or billed flows, whether a reply can be cancelled is a product decision; this rule still holds.
- Fails: The Send or mic button keeps its ready look during a reply, and a tap silently does nothing.
- Check: Tap the primary button during each busy state: it either stops the request or visibly can't be tapped.
- Source: Interaction practice; WCAG 2.2 SC 4.1.2 Name, Role, Value for the disabled state. Checked 2026-12-10.

### `ai-stop-cancels-server` Stop cancels the work, not just the rendering

- Do: Stopping aborts the server request (and its tool calls), so it saves time and cost.
- Fails: The UI stops drawing but the model keeps generating and billing in the background.
- Check: Stop mid-stream and watch the network panel or server logs: the request ends.
- Source: Interaction practice; Fetch `AbortController`. Checked 2026-12-10.

### `ai-long-task` Long agent tasks show steps and can be cancelled

- Do: Long agent tasks show a step list or progress and can be cancelled. Beyond about ten seconds, let them run in the background and notify on completion.
- Fails: A two-minute task shows one spinner and blocks the window.
- Check: Start a long task: steps are visible, Cancel works, and the user can leave and come back.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

## Rendering a stream

### `stream-batching` Batch stream updates

- Do: Batch updates to animation frames; don't re-render the whole transcript for every token.
- Fails: Long answers make the page stutter and the input lag while streaming.
- Check: Profile a long stream: frame times stay under budget and typing in the composer stays responsive.
- Source: Rendering practice; `requestAnimationFrame`. Checked 2026-12-10.

### `stream-partial-markdown` Partial Markdown doesn't flicker

- Do: Hold back an unclosed code fence, table or link until it can be drawn as what it will become.
- Fails: A code block renders as plain text with backticks, then snaps into a code block a second later; tables flash as pipes.
- Check: Stream an answer with a code block and a table at slow speed: no raw syntax flashes.
- Source: Rendering practice; no external standard. Checked 2026-12-10.

### `stream-reading-position` Streaming doesn't move what the user reads

- Do: Text doesn't reflow above the reading position. Follow the stream only while the user is at the bottom; once they scroll up, stop following and show "jump to latest" (`bottom-anchored` in state-continuity.md). Text can be selected and copied while streaming; code blocks have their own copy button.
- Fails: Scrolling up to reread something during a long answer gets yanked back down with every token.
- Check: Scroll up mid-stream and select text: the view stays and the selection survives.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

## Regenerate and edit

### `ai-versions-kept` Regenerating keeps earlier versions

- Do: Regenerating or editing an earlier message keeps the previous versions reachable (for example "2 / 3" arrows). Editing a sent message branches from it; say what happens to the later messages.
- Fails: Regenerate throws away an answer the user liked better.
- Check: Regenerate twice: all three answers are reachable.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

## Errors

### `ai-named-errors` Name the failure

- Do: Name the failure, because each has a different next step: offline, timeout, rate limit or quota, input too long, refused by policy, tool or permission failure. Offer Retry, and where it fits a smaller fix ("remove the attachment", "shorten the input").
- Fails: Every failure says "Something went wrong", so the user retries a request that can only fail again.
- Check: Trigger each failure type and read the message: each points to a different next step.
- Source: Interaction practice; WCAG 2.2 SC 3.3.3 Error Suggestion. Checked 2026-12-10.

## Context the model sees

### `ai-context-visible` Show what goes with the request

- Do: Show what is sent with the request (attached files, selected text, the current page or document, memory) as removable chips in or above the composer. Flag limits before Send (an attachment too large, context too long), not as an error afterwards. When the model can't see something the user assumes it can (another tab, an earlier session), say so.
- Fails: The user asks about "this document" while nothing was attached, and gets a confident answer about something else.
- Check: Attach, select and remove context: the chips match what the request carries (inspect the payload).
- Source: Interaction practice; no external standard. Checked 2026-12-10.

## Autonomy follows risk

### `ai-autonomy-by-risk` How much the AI does alone depends on what a mistake costs

- Do: Suggest (ghost text, preview, draft: nothing changes until accepted) → apply with undo (reversible, local changes with a visible Undo) → ask first (anything irreversible or outward-facing: sending, paying, deleting, publishing, changing permissions) with a confirmation that shows the exact effect: recipient, amount, what will be deleted. Let the user move a task between levels; never remove the confirmation for irreversible actions.
- Fails: An agent sends an email or deletes files with no confirmation, or asks before every harmless edit.
- Check: List the AI's actions and their level; every irreversible or outward-facing one confirms with its exact effect.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

### `ai-review-changes` AI edits arrive as a reviewable proposal

- Do: Changes to existing content arrive as a diff with accept or reject per hunk and for all. Non-text changes (settings, images, data) show before and after. Accepted changes undo as one step.
- Fails: The AI rewrites a document in place and the user can't see or undo what changed.
- Check: Ask for an edit: a diff appears; accept it, then undo once: the original is back.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

## Inline completion

### `ghost-text` Ghost text never changes anything until accepted

- Do: Gray text after the caret. Tab accepts, Esc dismisses, typing something else ignores it. It doesn't move the caret or change text until accepted. Show it only when it arrives quickly; a suggestion that lands after the user moved on is noise. Never show or accept it during IME composition (`ime-enter` in cjk-typography.md).
- Fails: Tab inserts a stale suggestion over what the user typed; a suggestion appears mid-pinyin and Enter accepts it.
- Check: Type fast, then Tab: only a suggestion visible at that moment is accepted. Type with a Pinyin IME: no ghost text during composition.
- Source: Interaction practice; UI Events composition events. Checked 2026-12-10.

## Trust

### `ai-trust-calibration` Show sources and uncertainty honestly

- Do: Factual answers link their sources, and the link shows the domain. State uncertainty in words ("I couldn't find…", "this is an estimate"); no confidence percentages the model can't back. Label AI-generated content where it could be mistaken for the user's own or for system facts; model output never fills a field that looks like verified data without saying so. Feedback (thumbs, report) is one tap and never blocks the flow.
- Fails: A generated summary sits in a field styled like an official record, and users treat it as fact.
- Check: Find every place model output lands; each is labeled or visibly distinct.
- Source: Interaction practice; no external standard. Checked 2026-12-10.

### `safe-rendering` Render model output as untrusted input

- Do: Sanitize Markdown and HTML. Never run model-provided scripts in the app's origin; render generated UI and code previews in a sandbox. Links show their real destination. Actions the model proposes (open a URL, run a command, call a tool) go through `ai-autonomy-by-risk`. Generated interface elements follow the same design-system and accessibility rules as hand-written ones.
- Fails: A prompt-injected answer renders `<img onerror=…>` and runs script in the app's origin.
- Check: Feed a response containing HTML, a `javascript:` link and a script tag: none execute, and the link shows its real target.
- Source: OWASP guidance on XSS and LLM output handling. Checked 2026-12-10.

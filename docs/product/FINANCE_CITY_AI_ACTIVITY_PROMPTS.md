# Finance City — AI Activity Authoring & Engineering Prompts

**Version:** 0.1  
**Companion contract:** `FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md`  
**Purpose:** پرامپت‌های استاندارد برای بررسی پروژه، تثبیت قرارداد، توسعهٔ تدریجی SDK و ساخت/تطبیق Activityهای مستقل HTML با کمک AI.

> مهم: قرارداد Activity نسخهٔ پیشنهادی v0.1 است و تمام APIهای هدف الزاماً در کد فعلی پیاده‌سازی نشده‌اند. تا زمانی که Repository Audit و تصمیم‌های فنی تأیید نشده‌اند، هیچ‌یک از نام‌های API پیشنهادی را به‌عنوان قابلیت موجود فرض نکن. هر جا قرارداد و کد فعلی تفاوت دارند، تفاوت را گزارش کن و برای مهاجرت پیشنهاد بده؛ رفتار موجود را بی‌اجازه نشکن.

---

## روش استفاده

1. این فایل و `FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md` را در ریشهٔ Repository قرار بده.
2. اگر از Claude Code استفاده می‌کنی، ابتدا Prompt 0 را اجرا کن.
3. پس از تأیید گزارش، به‌ترتیب Promptهای لازم را اجرا کن؛ همه را یک‌جا اجرا نکن.
4. برای ساخت یک Activity جدید، از Prompt 4 استفاده کن؛ برای Activity موجود، Prompt 5.
5. انتشار یا تغییر دیتابیس، API، SDK و سیاست حریم خصوصی باید پس از تست و تأیید انسانی باشد.

## قواعد ثابت برای تمام Promptها

- Finance City محصول مستقل است؛ آن را به Hormat Studio یا موتور مشترک دیگری وابسته نکن.
- هدف، Activityهای مستقل با قرارداد مشترک است؛ نه تبدیل همه‌چیز به یک Engine یا UI داده‌محور واحد.
- آزادی HTML/CSS/JS، طراحی بصری، انیمیشن، صحنه‌ها و منطق داخلی Activity حفظ شود.
- در مرز اتصال از Activity Contract و SDK استفاده شود؛ Activity در حالت iframe مستقیماً به PocketBase یا API داخلی سایت متصل نشود.
- `FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md` مرجع قرارداد پیشنهادی است؛ اما وضعیت واقعی Repository باید جداگانه بررسی شود.
- `public/fc-sdk.js` و مسیرهای فعلی تا زمان طراحی migration حفظ شوند. API جدید را بدون بررسی سازگاری به‌جای API فعلی ننشان.
- هر اجرای Activity یک Session مستقل و تاریخچه‌پذیر است؛ Result قبلی نباید با اجرای جدید overwrite شود.
- تکمیل Activity، نمرهٔ بازی یا انتخاب سناریو را به‌عنوان بهبود واقعی وضعیت مالی تفسیر نکن.
- پاسخ خام، متن آزاد، درآمد/بدهی/دارایی دقیق و دادهٔ حساس به‌صورت پیش‌فرض local-only هستند.
- فقط فیلدهای allowlist شده با purpose مشخص و رضایت لازم می‌توانند Sync شوند.
- هیچ Goal یا Action واقعی بدون تأیید کاربر ساخته نشود.
- AI حق انتشار، deploy، تغییر دادهٔ production یا اجرای migration مخرب را ندارد.
- از ساخت abstraction، dependency، سرویس، داشبورد یا مستندات غیرضروری خودداری کن.
- تغییرات کوچک، قابل بازبینی و قابل برگشت باشند.
- در پایان هر کار، فایل‌های تغییرکرده، دلیل تغییر، تست‌ها، ریسک‌ها و کارهای انجام‌نشده را گزارش کن.

---

# Prompt 0 — Repository Audit (فقط بررسی، بدون تغییر فایل)

**زمان اجرا:** اولین کار Claude Code در Repository.

```text
You are the Solution Architect and Repository Auditor for Finance City.

Read these files first:
- FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md
- FINANCE_CITY_AI_ACTIVITY_PROMPTS.md
- existing project instructions such as CLAUDE.md, README, package.json, and relevant docs.

Finance City is an independent product. Do not introduce a dependency on Hormat Studio or propose rebuilding the project as a universal data-driven engine. The intended architecture is independent HTML activities with a stable integration contract.

TASK: Perform a READ-ONLY repository audit. Do not edit, create, delete, rename, format, or migrate any files. Do not run deployment or production operations.

Inspect the actual implementation, especially:
- public/fc-sdk.js and all current FC methods
- Activity/game/worksheet launchers and iframe wrappers (including Game.astro or equivalents)
- postMessage sender and receiver code
- current HTML worksheets and games
- activity/course metadata and content loaders
- PocketBase hooks, collections, rules, and REST usage
- localStorage / IndexedDB usage
- result, event, progress, profile, and session persistence
- privacy and consent explanations
- tests, build scripts, validation tools, and deployment configuration.

For every important finding, cite the exact file path and relevant function or line range where possible. Separate:
A. Verified current behavior in code
B. Behavior described only in documentation
C. Proposed target behavior from the Activity Contract
D. Unknowns that require a human decision

Produce a concise but sufficiently detailed report with:
1. Current architecture diagram (actual, not aspirational).
2. Current FC SDK API inventory: method, signature, caller, receiver, persistence behavior, and limitations.
3. Current Activity inventory: path, type, launch mode, SDK usage, input/output behavior, and known issues.
4. Current event/result/session data flow from browser to backend.
5. iframe security review: sandbox flags, origin checks, source-window checks, targetOrigin, message schema validation, and navigation risks.
6. Privacy review: what remains local, what is transmitted, and whether server allowlisting is enforced.
7. Compatibility gaps against FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md.
8. Smallest safe migration path that preserves current URLs and behavior.
9. A list of decisions requiring owner approval.
10. A proposed first vertical-slice Activity to validate the contract.

Do not claim a feature exists merely because the contract describes it. Do not invent missing code or schemas. If a file or behavior cannot be verified, label it unknown.

End with a prioritized plan: P0 safety/data integrity, P1 contract compatibility, P2 authoring convenience, P3 future xAPI. No code changes.
```

**خروجی مورد انتظار:** گزارش شناخت پروژه؛ نه کد جدید.

---

# Prompt 1 — Contract Review & Decisions (تثبیت نسخهٔ 1 قرارداد)

**پیش‌نیاز:** گزارش Prompt 0.

```text
Act as the Solution Architect for Finance City.

Read:
- FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md
- the Repository Audit report produced in the previous task
- the actual source files referenced by that report.

TASK: Review the proposed Activity Contract against the real codebase and prepare a decision-ready Contract v1 proposal. Do not implement the SDK or change runtime behavior yet.

Preserve the architecture: independent HTML/CSS/JS Activities, shared integration boundary, SDK-first, local-first, append-only Activity Sessions, explicit sync allowlist, and user approval for creating actions.

Resolve or explicitly flag:
1. Stable activity ID and semantic version rules.
2. Manifest schema and validation approach (YAML parser + JSON Schema or Zod; recommend the smallest fit with the current stack).
3. Input context schema and how the Host passes it.
4. Output schema and field-level privacy metadata.
5. Event envelope, event names, payload size limits, timestamps, session ID, and idempotency.
6. Session lifecycle: start, checkpoint, complete, abandon, resume, retry.
7. Result semantics: append-only attempts, revisions, and checkpoints.
8. SDK public API and compatibility aliases for current FC methods.
9. postMessage message envelope, protocol version, origin/source validation, and error responses.
10. Local persistence rules and namespace isolation per activity/session.
11. REST endpoints and authorization boundaries, only where needed.
12. Consent and sync behavior.
13. Accessibility and standalone behavior.
14. xAPI mapping as a future adapter, not an MVP dependency.

For every proposed field or method, explain why it is necessary. Avoid speculative features. Use exact examples. Do not silently change existing data semantics.

Deliver:
- a change proposal with MUST / SHOULD / MAY requirements;
- a compatibility table: current implementation vs Contract v1;
- a list of breaking and non-breaking changes;
- migration steps and rollback plan;
- unresolved product decisions, each with a recommended default.

Do not edit source files. If you recommend editing the contract document, show the proposed sections or a patch for human approval first.
```

---

# Prompt 2 — SDK & Host Bridge Implementation (توسعهٔ تدریجی SDK)

**پیش‌نیاز:** Prompt 0 و تأیید تصمیم‌های Prompt 1.

```text
You are implementing the approved Finance City Activity Contract in the existing repository.

Before coding, re-read:
- FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md
- the approved Contract v1 decisions
- the actual current SDK and Host/iframe implementation.

TASK: Implement the smallest safe, backward-compatible SDK/Host Bridge increment. Do not rewrite the app architecture.

Requirements:
1. Preserve existing public FC methods and behavior unless an approved migration explicitly changes them.
2. Add the approved versioned Activity API through an adapter/facade. Do not assume proposed method names are already implemented.
3. Implement `FC.ready`, context retrieval, session lifecycle, event tracking, local state, result submission, capability detection, and action draft proposal only to the extent approved by Contract v1.
4. Validate activity ID, contract version, event names, payload shape, payload size, and output allowlist.
5. Keep free text and exact financial values local-only by default. Reject or strip unapproved fields at the sync boundary; do not rely on the Activity UI to enforce privacy.
6. Ensure each run has a distinct session ID. Do not overwrite prior attempts.
7. Make offline behavior explicit: queue eligible sync items safely, avoid duplicate submissions, and expose pending/error state through the approved API.
8. Harden iframe messaging: exact allowed target origin, validate event.origin, validate event.source against the expected iframe window, validate message schema and protocol version, reject unknown message types, and avoid wildcard origin where a known origin is available.
9. Do not expose PocketBase credentials, privileged tokens, or internal collections to iframe code.
10. Keep standalone fallback behavior for Activities where specified.
11. Add focused unit/integration tests for valid and invalid messages, privacy rejection, duplicate events, session separation, offline retry, and legacy API compatibility.

Implementation constraints:
- First show a short implementation plan and list of files to change.
- Prefer small modules and reuse existing utilities.
- No new dependency unless necessary; explain any proposed dependency before adding it.
- No unrelated refactor or visual redesign.
- Do not modify production data, secrets, deployment configuration, or live PocketBase collections without explicit approval.
- Run the relevant tests and build. If a test cannot run, explain why.

After implementation, report exact files changed, public API added, legacy behavior preserved, test commands/results, known limitations, and rollback steps.
```

---

# Prompt 3 — Activity Manifest & Contract Validator

```text
Act as a pragmatic TypeScript/Astro engineer for Finance City.

Read the Activity Contract, approved Contract v1 decisions, and inspect the existing validation/build setup before choosing an implementation.

TASK: Add a small validator for Activity manifests and their declared HTML integration contract.

The validator should check, as applicable to the approved schema:
- required contract_version, activity.id, activity.version, type, entry, runtime, session, privacy;
- stable ID format and semantic version format;
- unique input/output IDs;
- supported primitive types and valid enum values;
- every output has explicit privacy classification, storage, sync flag, and purpose where required;
- sync=true is allowed only for explicitly approved classifications/purposes;
- event names are from the allowed event registry;
- referenced entry files exist;
- declared SDK version is compatible with the supported SDK;
- declared output IDs match the result schema used by the Activity where statically discoverable;
- `manifest_verified_against_html` is not automatically set to true just because YAML parses.

Provide:
1. A CLI command that validates one Activity or all Activities.
2. Clear file-path and field-path error messages.
3. A non-zero exit code on validation failure.
4. A machine-readable JSON report if easy within the existing stack.
5. A small fixture set for valid and invalid manifests.

Do not create a large CMS or authoring framework. Do not migrate all existing content in this task. First report the intended files and schema choice, then implement the smallest version after approval.
```

---

# Prompt 4 — Build a New Independent HTML Activity (پرامپت اصلی تولید بازی/کاربرگ)

**این Prompt را برای هر Activity جدید کپی کن و بخش نیازمندی Activity را پر کن.**

```text
You are an expert interaction designer and front-end Activity developer working on Finance City.

Read these project files first:
- FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md
- FINANCE_CITY_AI_ACTIVITY_PROMPTS.md
- the approved Activity Contract v1 / SDK usage guide
- one or two existing Activities selected as examples of integration (do not copy their visual design unless requested).

IMPORTANT ARCHITECTURE:
Build an independent HTML/CSS/JavaScript Activity. Do not turn it into a generic engine, a universal component system, or a Hormat Studio package. The Activity is free to have its own visual language, layout, animation, scene structure, game mechanics, and internal state. Standardize only its integration boundary with Finance City.

ACTIVITY BRIEF — replace these values before running:
- Activity ID: [e.g. resilience.emergency-fund.simulator]
- Title (fa/en): [title]
- Type: [worksheet | game | simulation | calculator | reflection | assessment | interactive_story | tool]
- Learning purpose: [what the user should understand or practice]
- Target user/context: [audience]
- Main experience: [describe the activity]
- Visual direction: [style, colors, layout, motion, references]
- Required interactions: [choices, sliders, drag/drop, steps, etc.]
- Required outputs: [only useful structured outcomes]
- Inputs from Finance City: [minimum required context]
- Standalone mode: [yes/no]
- Printable: [yes/no]
- Languages/directions: [fa-RTL, en-LTR, etc.]
- Constraints: [mobile, offline, time, assets, etc.]

DELIVERABLES:
1. `activity.yaml` manifest following the approved contract.
2. `index.html` entry point.
3. CSS and JS/assets in a small folder structure appropriate to complexity. A single HTML file is acceptable for a small Activity.
4. `README.md` with run instructions, integration notes, and declared dependencies.
5. `tests/contract-cases.json` or equivalent test cases for valid outputs and edge cases.
6. A short author note explaining the Activity's state flow and data lifecycle.

IMPLEMENTATION RULES:
- Use the approved FC SDK API only. Do not invent methods. If a required method is missing, stop and report the gap rather than calling a guessed API.
- Call the readiness method before using Host context. Handle SDK unavailable/timeout with a clear standalone fallback if standalone=true.
- Start one new Activity Session per attempt. Resume only the same session when the approved resume contract says so.
- Keep raw answers, free-text reflections, exact income/debt/assets, and other sensitive values local-only by default.
- Submit only compact, derived, allowlisted outputs. Every output must match the manifest schema.
- Track only useful events. Do not send every slider movement, keystroke, or raw answer as an event.
- Do not create a Goal or Action automatically. If useful, submit an action draft for the Host to show to the user for confirmation.
- Completion must follow the manifest completion rule. Reaching the final screen is not automatically completion unless specified.
- A completed Activity is evidence of participation, not evidence that the user's financial condition improved.
- Do not call PocketBase or Finance City REST endpoints directly from the Activity.
- Do not read or modify the parent page DOM. Use the SDK bridge.
- Avoid external CDN dependencies unless declared and justified. Prefer local assets and graceful fallbacks.
- Support keyboard operation, visible focus, labels, sufficient contrast, and reduced-motion preferences.
- Ensure responsive behavior on mobile and desktop. Respect Persian RTL and English LTR.
- Do not use fake buttons or controls. Every visible interactive control must work.
- Do not add analytics, trackers, remote fonts, or third-party requests without approval.

DESIGN QUALITY:
The visual result should feel like a finished, intentional product—not a generic form. Use the requested visual direction. You may create custom scenes and transitions, but keep navigation understandable, provide feedback, and avoid motion that blocks task completion.

WORKFLOW:
A. First inspect the repository and identify the correct Activity location and SDK version.
B. Return a short plan and proposed manifest (including privacy classification) before implementation.
C. Wait for approval if the manifest introduces new synced fields, new event names, sensitive inputs, new dependencies, or new backend requirements.
D. Implement the Activity.
E. Run manifest validation, contract tests, and the project build where available.
F. Test both embedded and standalone modes when applicable.
G. Report files created, exact SDK methods used, data sent vs kept local, test results, and remaining gaps.

Do not modify unrelated pages, course metadata, global SDK, backend schema, or production configuration as part of this Activity task unless separately approved.
```

---

# Prompt 5 — Adapt an Existing HTML Worksheet/Game

```text
You are adapting an existing Finance City HTML worksheet/game to the shared Activity Contract.

Read the Activity Contract and inspect the complete existing Activity before editing. Preserve its current learning content, interaction logic, visual identity, and standalone behavior unless a specific defect is documented.

TASK: Add or repair only the integration boundary so the existing Activity can communicate with Finance City through the approved SDK.

Before editing, report:
1. Existing inputs and where they come from.
2. Existing state and where it is stored.
3. All user answers and outputs.
4. Which fields are free text, exact financial values, or otherwise sensitive.
5. Existing completion logic.
6. Current SDK calls, direct network calls, and parent-window messaging.
7. Proposed manifest and field-by-field privacy policy.

Then, after approval:
- create/update `activity.yaml`;
- map existing inputs to the approved context contract;
- map only useful outputs to the approved result contract;
- keep raw answers and sensitive values local-only;
- add meaningful events without logging every interaction;
- implement session start/complete/abandon behavior;
- preserve existing saved data and provide a migration or compatibility strategy if storage keys change;
- replace direct parent access or direct backend calls with the SDK only where required;
- preserve print/export behavior if present;
- add contract test cases.

Do not redesign the UI, rewrite the Activity in React, change its game mechanics, or refactor unrelated code. Do not set manifest verification flags to true until the HTML and manifest have actually been compared and tests pass.

Finish with a before/after mapping table and test evidence.
```

---

# Prompt 6 — Activity Contract QA & Security Review

```text
Act as an independent QA and application-security reviewer for this Finance City Activity.

Read:
- FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md
- the Activity manifest
- all Activity HTML/JS/CSS files
- the SDK and Host bridge implementation
- the test cases and actual test output.

Do not change files in the first pass. Review:
1. Manifest validity and actual HTML/manifest consistency.
2. SDK method names and version compatibility.
3. Session ID uniqueness and attempt history behavior.
4. Result schema and output allowlist.
5. Raw answers, free text, and exact financial values leaking into events/results/network logs.
6. Consent behavior and whether optional sync is actually optional.
7. iframe sandbox, origin/source validation, message schema, targetOrigin, and unexpected message handling.
8. Direct network calls, third-party scripts, CDN, trackers, and data exfiltration risks.
9. Offline, reload, resume, duplicate submit, and abandon behavior.
10. Completion correctness and misleading progress claims.
11. Keyboard, focus, contrast, screen-reader labels, reduced motion, mobile layout, and RTL/LTR.
12. Broken controls, invalid states, empty values, malformed payloads, and oversized payloads.

Classify findings as BLOCKER / HIGH / MEDIUM / LOW. For each finding include evidence (file and line/function), impact, and the smallest recommended fix.

Do not equate activity completion with financial improvement. Do not approve sync fields that lack a clear purpose and privacy classification.

After the report, wait for approval before applying fixes. If asked to fix, change only confirmed findings and rerun relevant tests.
```

---

# Prompt 7 — Event Dictionary & xAPI Readiness (بدون راه‌اندازی LRS)

```text
Act as a learning-data architect for Finance City.

Read the Activity Contract and inspect the current event/result implementation. The goal is to keep Finance City's own event model simple and internally consistent while preserving a future path to xAPI.

TASK: Propose an event dictionary and mapping document. Do not install an LRS, add xAPI network calls, or change runtime code.

For each event define:
- stable event name;
- when it fires;
- required and optional properties;
- property types and allowed values;
- whether the event is local-only or sync-eligible;
- privacy purpose;
- deduplication/idempotency behavior;
- whether it represents participation, a choice, a learning check, a reflection, or a user-confirmed action.

Then provide a mapping table from Finance City events to possible xAPI Statement components:
- actor (pseudonymous identifier strategy; do not expose personal identity unnecessarily);
- verb;
- object/activity ID;
- result (only appropriate derived values);
- context (course/package/part/session/version);
- timestamp.

Use xAPI as an optional future export/adapter format. Do not force every UI event into xAPI. Do not send free text or exact financial data to an LRS by default. Clearly mark any mapping that needs product or privacy approval.

Deliver an event dictionary, example internal event payloads, example candidate xAPI statements, and a list of unresolved decisions. No code changes.
```

---

# Prompt 8 — Create a Reusable Claude Skill for Activity Authoring

**هدف:** پس از تثبیت SDK و Validator، این Prompt را اجرا کن تا یک Skill واقعی برای تولید فعالیت‌ها ساخته شود.

```text
Create a reusable Claude Code skill for authoring Finance City independent HTML Activities.

First inspect the repository instructions and the approved files:
- FINANCE_CITY_ACTIVITY_DATA_CONTRACT.md
- FINANCE_CITY_AI_ACTIVITY_PROMPTS.md
- approved SDK API reference
- manifest schema and validator command
- one verified example Activity.

Create a skill in the repository's existing skill/instructions convention. If no convention exists, propose a minimal location such as `.claude/skills/finance-city-activity-author/SKILL.md`; do not create multiple competing instruction systems.

The skill must guide Claude through:
1. Ask for or extract the Activity brief.
2. Inspect existing examples and reuse assets/patterns where appropriate.
3. Draft the manifest and privacy map before coding.
4. Identify any new synced field, event, dependency, or SDK capability requiring human approval.
5. Build an independent HTML/CSS/JS experience with custom visuals and mechanics.
6. Use only documented SDK APIs.
7. Keep sensitive/raw data local-first and sync allowlisted derived outputs only.
8. Implement session lifecycle and meaningful events.
9. Validate manifest, output schema, and HTML integration.
10. Test standalone/iframe modes, accessibility, mobile, RTL/LTR, offline, and error cases.
11. Produce a final review report and never publish automatically.

Include:
- concise workflow;
- non-negotiable rules;
- examples of good/bad data collection;
- a minimal Activity template;
- a preflight checklist;
- required final report format.

Keep the skill concise and operational. Put longer examples in reference files only if they are genuinely useful. Do not duplicate the entire Activity Contract inside the skill; link to it as the source of truth.

Do not claim the skill is complete until you test it on one small sample Activity and verify that it follows the manifest and SDK contract.
```

---

# Prompt 9 — Vertical Slice: Emergency Fund Activity

**پیشنهاد:** اولین نمونهٔ انتهابه‌انتها را روی Activity موجود صندوق اضطراری اجرا کن؛ نه اینکه یک نمونهٔ کاملاً جدید و جدا بسازی.

```text
Implement a controlled Finance City vertical slice using the existing Emergency Fund Activity as the pilot.

Read the Activity Contract, approved Contract v1, Repository Audit, and inspect the exact existing Emergency Fund files before making changes.

GOAL: Prove that one independent HTML Activity can:
1. launch from the existing Finance City page;
2. receive only the minimum approved context;
3. create a distinct session for each attempt;
4. save draft/progress locally and resume when supported;
5. emit a small set of meaningful events;
6. submit a schema-valid, privacy-approved result;
7. keep raw answers and exact financial values local-only;
8. optionally propose a user action without creating it automatically;
9. complete or abandon correctly;
10. appear in the user's activity history without overwriting previous attempts.

SCOPE LIMITS:
- One Activity only.
- No redesign of the whole Finance City profile.
- No new universal game engine.
- No xAPI/LRS implementation.
- No broad migration of all worksheets/games.
- No unrelated database or content refactor.

Before coding, create a checklist of the existing flow and the minimum files/collections/endpoints that must change. Identify data migration and rollback needs. Wait for approval before backend schema changes or production operations.

After implementation, demonstrate the full lifecycle with test cases: first run, second run, refresh/resume, offline run, duplicate submit, abandon, completion, and privacy rejection of a forbidden field.

Report what the pilot proves and what remains unproven. Do not describe this pilot as proof of learning effectiveness or financial improvement.
```

---

## پیشنهاد ترتیب اجرا

| ترتیب | Prompt | خروجی | اجازهٔ تغییر کد؟ |
|---:|---|---|---|
| 0 | Repository Audit | شناخت واقعیت پروژه | خیر |
| 1 | Contract Review | تصمیم‌های نسخهٔ 1 | خیر |
| 2 | SDK & Host Bridge | SDK سازگار و امن | پس از تأیید |
| 3 | Manifest Validator | ابزار اعتبارسنجی | پس از تأیید |
| 4 | New Activity | فعالیت HTML جدید | پس از تأیید Manifest |
| 5 | Adapt Existing Activity | اتصال فعالیت فعلی | پس از بررسی |
| 6 | QA & Security | گزارش QA | خیر، سپس اصلاح با تأیید |
| 7 | Event & xAPI Readiness | فرهنگ رویداد و نگاشت آینده | خیر |
| 8 | Claude Skill | Skill تکرارپذیر | پس از تثبیت قرارداد |
| 9 | Vertical Slice | نمونهٔ انتهابه‌انتها | پس از تأیید مراحل قبلی |

## معیار پذیرش هر Activity

- [ ] `activity.yaml` با schema نسخهٔ تأییدشده معتبر است.
- [ ] ID و version پایدار و مشخص‌اند.
- [ ] ورودی‌ها حداقلی و در manifest تعریف شده‌اند.
- [ ] تمام خروجی‌ها در manifest تعریف شده‌اند و نوع داده‌شان معتبر است.
- [ ] سیاست privacy برای هر خروجی روشن است.
- [ ] هیچ دادهٔ حساس یا خامی بدون مجوز Sync نمی‌شود.
- [ ] فقط SDK مستندشده برای اتصال به Host استفاده می‌شود.
- [ ] هر تلاش Session مستقل دارد.
- [ ] تکمیل و رهاکردن Activity درست ثبت می‌شود.
- [ ] Action فقط به‌صورت پیشنهاد است و نیاز به تأیید کاربر دارد.
- [ ] در حالت standalone و iframe رفتار قابل‌قبول دارد.
- [ ] رویدادها معنادار و کم‌حجم‌اند.
- [ ] تست Manifest و Contract موفق است.
- [ ] صفحه‌کلید، موبایل، RTL/LTR و reduced motion بررسی شده‌اند.
- [ ] نتیجهٔ Activity با بهبود واقعی وضعیت مالی اشتباه گرفته نمی‌شود.
- [ ] گزارش نهایی شامل فایل‌های تغییرکرده، تست‌ها، داده‌های local و synced و محدودیت‌هاست.

## قاعدهٔ طلایی

**AI می‌تواند Activity را طراحی و تولید کند؛ اما قرارداد داده را خودسرانه تغییر نمی‌دهد، دادهٔ حساس را Sync نمی‌کند، Sessionهای قبلی را overwrite نمی‌کند و چیزی را بدون تأیید انسان منتشر نمی‌کند.**

// Zod schemas for src/data/*.json. Shared by TS (src/data/index.ts) and node scripts.
import { z } from 'astro/zod';

const L = z.object({ fa: z.string(), en: z.string() });
const LA = z.object({ fa: z.array(z.string()), en: z.array(z.string()) });
const Cover = z.object({ alt: L, desc: z.string(), prompt: z.string() });

export const Topic = z.object({
	slug: z.string().regex(/^[a-z0-9-]+$/),
	title: L,
	icon: z.string().optional(),
	desc: L.optional(),
	access: z.enum(['public', 'member', 'premium']).default('public'),
	minutes: z.number().int().positive().optional(),
	level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
	tags: LA.optional(),
	hasExercise: z.boolean().default(false),
	engineLink: z.string().optional(),
	concepts: z.array(z.string()).default([]),
	videoUrl: z.string().url().optional(),
	cta: L.optional(),
	cover: Cover.optional(),
});
export const Path = z.object({
	id: z.string().regex(/^[a-z0-9-]+$/),
	icon: z.string().optional(),
	color: z.enum(['teal', 'amber', 'coral']).default('teal'),
	title: L, desc: L, cover: Cover.optional(),
	topics: z.array(Topic),
});
// S9b: one file per lesson (src/data/lessons/<path>/<slug>.json). slug + path come from the file location.
export const Lesson = Topic.omit({ slug: true }).extend({ order: z.number() }).strict();
// U1: ONE small file per package (src/data/packages/<path>/<package>.json). Lessons stay the source of truth for lesson metadata.
const Slug = z.string().regex(/^[a-z0-9-]+$/);
export const PackagePart = z.object({ id: Slug, lesson: Slug, title: L, anchor: L }).strict(); // anchor = heading slug inside the lesson page (per language)
export const Package = z.object({
	order: z.number(),
	title: L,
	status: z.enum(['active', 'coming-soon']).default('active'),
	objectives: LA.optional(),
	lessons: z.array(Slug).min(1),
	parts: z.array(PackagePart).default([]),
	activities: z.array(z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+\.(worksheet|simulation|game)$/, 'activity id = <path>.<slug>.<worksheet|simulation|game>')).default([]),
	indicators: z.array(z.string().regex(/^[a-z0-9_]+$/)).default([]),
}).strict();
export const PathMeta = Path.omit({ topics: true });
export const CoursesMetaSchema = z.object({ paths: z.array(PathMeta).min(1) });
export const CoursesSchema = z.object({ paths: z.array(Path).min(1) });

const Link = z.object({ label: L, href: z.string() });
export const SiteSchema = z.object({
	name: L, tagline: L, description: L,
	nav: z.array(Link.extend({ key: z.string(), icon: z.string().optional() })),
	footer: z.object({ columns: z.array(z.object({ title: L, links: z.array(Link) })), note: L }),
	social: z.array(z.object({ name: z.string(), icon: z.string().optional(), href: z.string().url() })),
	contact: z.object({ email: z.string() }),
	analytics: z.object({ ga4: z.string().nullable(), consentRequired: z.boolean() }),
	features: z.object({ accounts: z.boolean(), highlights: z.boolean(), comments: z.boolean() }),
});

const LL = z.object({ fa: z.string(), en: z.string() }).strict(); // both languages in ONE record: a missing one is a build error
export const UiGroupedSchema = z.record(z.record(LL));
export const UiSchema = z.object({ fa: z.record(z.string()), en: z.record(z.string()) });
export const GlossarySchema = z.array(z.object({ id: z.string(), fa: z.object({ term: z.string(), def: z.string() }), en: z.object({ term: z.string(), def: z.string() }) }));
export const ImagesSchema = z.array(z.object({ name: z.string(), w: z.number(), h: z.number(), fmt: z.string(), where: z.string(), alt: L, desc: z.string(), prompt: z.string() }));
export const HomeSchema = z.object({ stepIcons: z.array(z.string()), toolIcons: z.array(z.string()), firstLesson: z.string(), heroImage: z.object({ name: z.string(), w: z.number(), h: z.number() }), fa: z.record(z.any()), en: z.record(z.any()) });
export const HomeRawSchema = z.object({ stepIcons: z.array(z.string()), toolIcons: z.array(z.string()), firstLesson: z.string(), heroImage: z.object({ name: z.string(), w: z.number(), h: z.number() }), copy: z.record(z.object({ fa: z.any(), en: z.any() }).strict()) });

// U3: ONE small manifest per activity (src/data/activities/<path>/<slug>.<kind>.json). id = <path>.<slug>.<kind> comes from the file location (<= 40 chars: it travels in events).
// Not YAML, not hand-maintained in bulk: only activities that are built or about to be built. Contract: docs/ai/MEASUREMENT.md "Activity contract v1".
export const ActivityKind = z.enum(['worksheet', 'simulation', 'game']);
export const Activity = z.object({
	version: z.number().int().positive(), // bump when the meaning of the output (bands, flags, scale, fields) changes
	type: ActivityKind,
	status: z.enum(['live', 'planned']),
	title: L,
	entry: z.object({ fa: z.string().startsWith('/'), en: z.string().startsWith('/') }).strict().optional(), // required when live (validator)
	measures: z.array(z.string().regex(/^[a-z0-9_]+$/)).default([]), // must be indicators of the owning package
	completion: z.enum(['all_required_fields', 'game_end', 'user_submitted']),
	bands: z.array(z.string().regex(/^[a-z0-9_]+$/)).default([]), // worksheet fields (data-fc) that send a band, never the raw value
	mode: z.enum(['fields', 'api']).default('fields'), // U6: 'fields' = data-fc inputs auto-measured by the SDK; 'api' = single-file/SPA worksheet that calls FC.step/pick/stat and FC.session.complete itself
	storage: z.enum(['local_only', 'bands_only']).default('bands_only'), // what may leave the device (D5: exact values stay local)
}).strict();

// U5: indicator registry (src/data/indicators.json) + baseline assessment definition (src/data/baseline.json).
// MEASUREMENT_MAP sec. 4: no indicator may appear in the profile without definition, method, version and limitations.
export const Indicator = z.object({
	id: z.string().regex(/^[a-z0-9_]+$/), version: z.number().int().positive(), label: L, dimension: z.string(),
	construct_type: z.enum(['knowledge', 'self_report', 'scenario', 'action', 'context']), method: z.enum(['quiz', 'rubric', 'self_report', 'event', 'checkin']),
	definition: L, scale: z.object({ min: z.number().int(), max: z.number().int() }).strict(), direction: z.string().optional(),
	sensitivity: z.enum(['public', 'personal', 'sensitive']), retention: z.enum(['local_only', 'sync_optional', 'aggregate']), limitations: L,
}).strict();
const Opt = z.object({ id: z.string().regex(/^[a-z_]+$/), label: L }).strict();
export const Baseline = z.object({
	id: z.literal('baseline'), version: z.number().int().positive(), minutes: z.number().int().positive(),
	goals: z.array(Opt).min(2), incomePatterns: z.array(Opt).min(2),
	scale: z.array(z.object({ v: z.number().int(), label: L }).strict()).min(2),
	items: z.array(z.object({ id: z.string().regex(/^q_[a-z_]+$/), indicator: z.string(), text: L }).strict()).min(1).max(5),
	copy: z.record(L),
}).strict();

// U6: action catalog (src/data/actions.json). Templates are categorical on purpose: only the template id ever reaches the server, never a title or amount.
const ActionTemplate = z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), activity: z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+\.(worksheet|simulation|game)$/), indicator: z.string().regex(/^[a-z0-9_]+$/),
	cadence: z.enum(['weekly', 'biweekly', 'monthly']), title: L, hint: L, question: L, identity: z.enum(['saver', 'planner', 'protector', 'aware']).optional(), tiny: L.optional() }).strict();
export const ActionCatalog = z.object({ version: z.number().int().positive(), consentVersion: z.number().int().positive(), copy: z.record(L), identities: z.record(L).optional(), cues: z.record(L).optional(), templates: z.array(ActionTemplate).min(1) }).strict();

// U7: rule-based next step + review cadence (src/data/nextsteps.json). First matching rule wins; the last rule must be the fallback.
const NextWhen = z.object({ type: z.enum(['action_due', 'no_baseline', 'indicator_low', 'activity_not_done', 'review_due', 'fallback']), indicator: z.string().regex(/^[a-z0-9_]+$/).optional(), max: z.number().int().optional(), activity: z.string().optional() }).strict();
export const NextSteps = z.object({ version: z.number().int().positive(), reviewDays: z.number().int().min(7).max(365), copy: z.record(L),
	rules: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), when: NextWhen, text: L, cta: L, href: L }).strict()).min(1) }).strict();

// L1: plans + discount codes (src/data/plans.json). Display only: no payment gateway, no entitlement check (B1/U9).
export const PlansSchema = z.object({
	version: z.number().int().positive(), currency: L,
	plans: z.array(z.object({ id: z.enum(['free', 'premium']), price: z.number().int().min(0), name: L, tagline: L, features: LA }).strict()).length(2),
	codes: z.array(z.object({ code: z.string().regex(/^[A-Z0-9_-]{3,20}$/), percent: z.number().int().min(1).max(100) }).strict()),
	levels: z.array(z.object({ id: z.enum(['public', 'member', 'premium']), label: L, hint: L }).strict()).length(3),
}).strict();

// Q1: money-personality quiz (src/data/quiz.json). Result = attitude type, never a score. Mapping to indicators is added in D1.
const TypeId = z.enum(['saver', 'spender', 'investor', 'giver']);
export const QuizSchema = z.object({
	id: z.string(), version: z.number().int().positive(), minutes: z.number().int().positive(), indicator: z.string(),
	types: z.array(z.object({ id: TypeId, value: z.number().int().min(1).max(4), label: L, blurb: L, color: z.enum(['teal', 'amber', 'coral']), path: z.string(), lesson: z.string().nullable() }).strict()).length(4),
	questions: z.array(z.object({ id: z.string().regex(/^q_[a-z]+$/), text: L, options: z.array(z.object({ type: TypeId, text: L }).strict()).length(4) }).strict()).min(4).max(8),
	copy: z.record(L),
}).strict();

// D1: competency map (src/data/competency.json). 9 domains max, 3-5 indicators each, ONE axis per indicator, no overall score.
// measure.kind: ask (knowledge Asks of listed lessons) | baseline (self-report item) | checkin (My actions) | quiz (Q1) | planned (package that will add it).
const Axis = z.enum(['knowledge', 'attitude', 'behavior']);
export const CompetencySchema = z.object({
	version: z.number().int().positive(),
	axes: z.array(z.object({ id: Axis, label: L }).strict()).length(3),
	levels: z.array(z.object({ v: z.number().int(), label: L }).strict()).length(4),
	rules: z.object({ knowledge: z.object({ minAnswers: z.number().int(), cuts: z.array(z.number()).length(3) }).strict(), behavior: z.object({ weeks: z.number().int(), minAnswers: z.number().int(), cuts: z.array(z.number()).length(3) }).strict() }).strict(),
	domains: z.array(z.object({ id: z.string().regex(/^[a-z_]+$/), label: L, icon: z.string(), color: z.enum(['teal', 'amber', 'coral']), href: z.string().nullable(), packages: z.array(z.string()) }).strict()).max(9),
	indicators: z.array(z.object({
		id: z.string().regex(/^[a-z_]+$/), domain: z.string(), axis: Axis, label: L, definition: L, status: z.enum(['live', 'planned']), version: z.number().int().positive(),
		measure: z.object({ kind: z.enum(['ask', 'baseline', 'checkin', 'quiz', 'planned']), lessons: z.array(z.string()).optional(), package: z.string().optional() }).strict(),
		covers: z.array(z.string()).default([]),
	}).strict()),
	copy: z.record(L),
}).strict();

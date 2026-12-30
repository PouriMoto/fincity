// Single entry point for site data (JSON in this folder). Validated at import time, so a typo breaks the build, not the site.
import coursesRaw from './courses.json';
import { assembleCourses, assemblePackages, assembleActivities, flattenUi, flattenHome } from './load.mjs';
import siteRaw from './site.json';
import uiRaw from './ui.json';
import glossaryRaw from './glossary.json';
import homeRaw from './home.json';
// One JSON file per lesson (S9b); import.meta.glob keeps hot reload in `npm run dev`.
const lessonFiles = import.meta.glob('./lessons/*/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
// One small JSON per package (U1): curriculum layer above lessons.
const packageFiles = import.meta.glob('./packages/*/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
// One small manifest per activity (U3).
const activityFiles = import.meta.glob('./activities/*/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
import indicatorsRaw from './indicators.json';
import baselineRaw from './baseline.json';
import actionsRaw from './actions.json';
import nextStepsRaw from './nextsteps.json';
import plansRaw from './plans.json';
import quizRaw from './quiz.json';
import competencyRaw from './competency.json';
import { Indicator, Baseline, ActionCatalog, NextSteps, PlansSchema, QuizSchema, CompetencySchema } from './schema.mjs';
import { SiteSchema, GlossarySchema } from './schema.mjs';

export const courses = assembleCourses(coursesRaw, lessonFiles);
export const packages = assemblePackages(courses, packageFiles);
export const activities = assembleActivities(courses, activityFiles);
export const activityById = (id: string) => activities.find((a) => a.id === id);
export const indicators = indicatorsRaw.map((i) => Indicator.parse(i));
export const baseline = Baseline.parse(baselineRaw);
export const actionCatalog = ActionCatalog.parse(actionsRaw);
export const nextSteps = NextSteps.parse(nextStepsRaw);
export const plans = PlansSchema.parse(plansRaw);
export const quiz = QuizSchema.parse(quizRaw);
export const competency = CompetencySchema.parse(competencyRaw);
export const site = SiteSchema.parse(siteRaw);
export const ui = flattenUi(uiRaw);
export const glossary = GlossarySchema.parse(glossaryRaw);
export const home = flattenHome(homeRaw);

export type Lang = 'fa' | 'en';
export type PathDef = (typeof courses.paths)[number];
export type TopicDef = PathDef['topics'][number];

export const PATHS = courses.paths;
export type PackageDef = (typeof packages)[number];
export const packagesOf = (pathId: string) => packages.filter((p) => p.path === pathId);
export const packageOfLesson = (pathId: string, slug: string) => packages.find((p) => p.path === pathId && p.lessons.includes(slug));
export const pathById = (id: string) => PATHS.find((p) => p.id === id);

/** Parse a content id ("fa/learn/resilience/cashflow") or a URL pathname ("/fa/learn/resilience/cashflow/"). */
export function locate(idOrPath: string): { lang: Lang; path: string; slug: string; pathDef: PathDef; topic: TopicDef } | null {
	const m = idOrPath.replace(/^\//, '').replace(/\/$/, '').match(/^(fa|en)\/learn\/([^/]+)\/([^/]+)$/);
	if (!m) return null;
	const pathDef = pathById(m[2]);
	const topic = pathDef?.topics.find((t) => t.slug === m[3]);
	return pathDef && topic ? { lang: m[1] as Lang, path: m[2], slug: m[3], pathDef, topic } : null;
}

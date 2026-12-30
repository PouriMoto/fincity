/// <reference path="../pb_data/types.d.ts" />
// U5: immutable assessment snapshots (baseline now; package/check-in later). Insert-only, unique client_id => retry = no-op; a re-assessment is a NEW row.
// Only categorical answers (no amounts, no free text). Written only on an explicit "save to my account" with consent_version. Cascade-deleted with the user.
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');
	app.save(new Collection({
		type: 'base', name: 'fc_assessments',
		fields: [
			{ type: 'text', name: 'client_id', required: true, max: 20 },
			{ type: 'text', name: 'assessment_id', required: true, max: 20 },
			{ type: 'number', name: 'assessment_version', min: 1, max: 99 },
			{ type: 'text', name: 'scope', required: true, max: 12 },
			{ type: 'number', name: 'completed_at' },
			{ type: 'number', name: 'consent_version', min: 1, max: 99 },
			{ type: 'json', name: 'indicators', maxSize: 3000 },
			{ type: 'json', name: 'context', maxSize: 600 },
			{ type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
			{ type: 'autodate', name: 'created', onCreate: true },
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_asm_cid ON fc_assessments (client_id)', 'CREATE INDEX idx_fc_asm_user ON fc_assessments (user, assessment_id)'],
	}));
}, (app) => { try { app.delete(app.findCollectionByNameOrId('fc_assessments')); } catch (_) {} });

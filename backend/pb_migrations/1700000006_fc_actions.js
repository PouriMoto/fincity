/// <reference path="../pb_data/types.d.ts" />
// U6: "My actions" + check-ins. Categorical only: a template id (from src/data/actions.json), a cadence and a start date. No titles, no amounts, no free text.
// fc_actions: one row per action; only status may change later. fc_checkins: insert-only, one answer per (action, due date); a retry is a no-op.
// Both are written only on an explicit "save to my account" with consent_version, and are cascade-deleted with the user.
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');
	app.save(new Collection({
		type: 'base', name: 'fc_actions',
		fields: [
			{ type: 'text', name: 'client_id', required: true, max: 20 },
			{ type: 'text', name: 'template', required: true, max: 40 },
			{ type: 'text', name: 'activity', max: 40 },
			{ type: 'text', name: 'indicator', max: 50 },
			{ type: 'text', name: 'cadence', required: true, max: 10 },
			{ type: 'text', name: 'start', required: true, max: 10 },
			{ type: 'text', name: 'cal', max: 1 },
			{ type: 'text', name: 'status', required: true, max: 8 },
			{ type: 'number', name: 'consent_version', min: 1, max: 99 },
			{ type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
			{ type: 'autodate', name: 'created', onCreate: true },
			{ type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_act_cid ON fc_actions (client_id)', 'CREATE INDEX idx_fc_act_user ON fc_actions (user, status)'],
	}));
	app.save(new Collection({
		type: 'base', name: 'fc_checkins',
		fields: [
			{ type: 'text', name: 'client_id', required: true, max: 20 },
			{ type: 'text', name: 'action', required: true, max: 20 },
			{ type: 'text', name: 'due', required: true, max: 10 },
			{ type: 'text', name: 'answer', required: true, max: 8 },
			{ type: 'number', name: 'at' },
			{ type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
			{ type: 'autodate', name: 'created', onCreate: true },
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_ck_cid ON fc_checkins (client_id)', 'CREATE UNIQUE INDEX idx_fc_ck_due ON fc_checkins (user, action, due)', 'CREATE INDEX idx_fc_ck_user ON fc_checkins (user, action)'],
	}));
}, (app) => { ['fc_checkins', 'fc_actions'].forEach((n) => { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} }); });

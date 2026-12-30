/// <reference path="../pb_data/types.d.ts" />
// U4: append-only activity history. Rows are only INSERTED (never updated); unique `sid` makes a retry a no-op. fc_results is untouched (legacy latest-state).
// Written only for signed-in users (D5: saving needs an account). Deleting the account deletes its rows (cascade).
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');
	const created = { type: 'autodate', name: 'created', onCreate: true };
	const user = { type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true };
	app.save(new Collection({
		type: 'base', name: 'fc_activity_sessions',
		fields: [
			{ type: 'text', name: 'sid', required: true, max: 20 },
			{ type: 'text', name: 'aid', required: true, max: 60 },
			{ type: 'text', name: 'activity', required: true, max: 40 },
			{ type: 'number', name: 'version', min: 1, max: 99 },
			{ type: 'text', name: 'ref', max: 300 },
			{ type: 'text', name: 'status', required: true, max: 12 }, // completed
			user, created,
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_as_sid ON fc_activity_sessions (sid)', 'CREATE INDEX idx_fc_as_user ON fc_activity_sessions (user, activity)'],
	}));
	app.save(new Collection({
		type: 'base', name: 'fc_activity_results',
		fields: [
			{ type: 'text', name: 'sid', required: true, max: 20 },
			{ type: 'text', name: 'activity', required: true, max: 40 },
			{ type: 'number', name: 'version', min: 1, max: 99 },
			{ type: 'json', name: 'data', maxSize: 4000 }, // bands / flags / small ints only (lib.js::safe)
			user, created,
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_ar_sid ON fc_activity_results (sid)'],
	}));
	app.save(new Collection({
		type: 'base', name: 'fc_activity_events',
		fields: [
			{ type: 'text', name: 'sid', required: true, max: 20 },
			{ type: 'text', name: 'activity', required: true, max: 40 },
			{ type: 'text', name: 'event', required: true, max: 40 },
			{ type: 'json', name: 'data', maxSize: 1000 },
			{ type: 'number', name: 'ts' },
			user, created,
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_ae_uq ON fc_activity_events (sid, event)'],
	}));
}, (app) => {
	['fc_activity_events', 'fc_activity_results', 'fc_activity_sessions'].forEach((n) => { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} });
});

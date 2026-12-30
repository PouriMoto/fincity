/// <reference path="../pb_data/types.d.ts" />
// Finance City collections. API rules are null (superuser only): all access goes through pb_hooks/fc.pb.js
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');
	const created = { type: 'autodate', name: 'created', onCreate: true };
	const updated = { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true };
	const user = { type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1 };

	app.save(new Collection({
		type: 'base', name: 'fc_events',
		fields: [
			{ type: 'text', name: 'aid', required: true, max: 60 },
			{ type: 'text', name: 'event', required: true, max: 40 },
			{ type: 'json', name: 'data', maxSize: 4000 },
			{ type: 'text', name: 'path', max: 300 },
			{ type: 'number', name: 'ts' },
			user, created,
		],
		indexes: ['CREATE INDEX idx_fc_events_aid ON fc_events (aid)', 'CREATE INDEX idx_fc_events_event ON fc_events (event)'],
	}));

	app.save(new Collection({
		type: 'base', name: 'fc_asks',
		fields: [
			{ type: 'text', name: 'ask_id', required: true, max: 80 },
			{ type: 'text', name: 'aid', required: true, max: 60 },
			{ type: 'number', name: 'choice', min: 0, max: 50 }, // not required: PocketBase treats 0 as blank
			user, created,
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_asks_uq ON fc_asks (ask_id, aid)'],
	}));

	app.save(new Collection({
		type: 'base', name: 'fc_results',
		fields: [
			{ type: 'text', name: 'aid', required: true, max: 60 },
			{ type: 'text', name: 'kind', required: true, max: 20 },   // ask | mission | lesson | think | game | worksheet (S10)
			{ type: 'text', name: 'ref', required: true, max: 300 },   // ask id, mission id, or lesson path
			{ type: 'json', name: 'data', maxSize: 4000 },
			user, created, updated,
		],
		indexes: [
			'CREATE UNIQUE INDEX idx_fc_results_uq ON fc_results (aid, kind, ref)',
			'CREATE INDEX idx_fc_results_user ON fc_results (user)',
		],
	}));
}, (app) => {
	['fc_results', 'fc_asks', 'fc_events'].forEach((n) => {
		try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
	});
});

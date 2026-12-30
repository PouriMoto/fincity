/// <reference path="../pb_data/types.d.ts" />
// B1/fc_plans: who has the Premium plan. Written ONLY by the server (code activation route or the admin dashboard); clients cannot read or write it directly (rules stay superuser-only,
// they ask GET /fc/plan). One row per grant: user, plan, source (code|admin|payment), the activation code used, active flag, expires_at (ms epoch, 0 = never). Cascade-deleted with the user.
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');
	app.save(new Collection({
		type: 'base', name: 'fc_plans',
		fields: [
			{ type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
			{ type: 'text', name: 'plan', required: true, max: 10 },
			{ type: 'text', name: 'source', required: true, max: 10 },
			{ type: 'text', name: 'code', max: 20 },
			{ type: 'bool', name: 'active' },
			{ type: 'number', name: 'expires_at', min: 0 },
			{ type: 'autodate', name: 'created', onCreate: true },
			{ type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
		],
		indexes: ['CREATE INDEX idx_fc_plans_user ON fc_plans (user, active)', 'CREATE INDEX idx_fc_plans_code ON fc_plans (code)'],
	}));
}, (app) => { try { app.delete(app.findCollectionByNameOrId('fc_plans')); } catch (_) {} });

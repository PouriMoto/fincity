/// <reference path="../pb_data/types.d.ts" />
// S11b: admin comments (user optional + admin flag) and moderation notices shown in the member's profile. Rules stay null (superuser only).
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');
	const c = app.findCollectionByNameOrId('fc_comments');
	c.fields.getByName('user').required = false;
	c.fields.add(new BoolField({ name: 'admin' }));
	app.save(c);
	app.save(new Collection({
		type: 'base', name: 'fc_notices',
		fields: [
			{ type: 'relation', name: 'user', required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
			{ type: 'text', name: 'text', required: true, max: 500 },
			{ type: 'text', name: 'ref', max: 60 },           // optional: comment id the warning is about
			{ type: 'bool', name: 'read' },
			{ type: 'autodate', name: 'created', onCreate: true },
		],
		indexes: ['CREATE INDEX idx_fc_notices_user ON fc_notices (user, read)'],
	}));
}, (app) => {
	try { app.delete(app.findCollectionByNameOrId('fc_notices')); } catch (_) {}
	try { const c = app.findCollectionByNameOrId('fc_comments'); c.fields.removeByName('admin'); c.fields.getByName('user').required = true; app.save(c); } catch (_) {}
});

/// <reference path="../pb_data/types.d.ts" />
// S11 community. API rules are null (superuser only): public access goes through pb_hooks/comments.pb.js
migrate((app) => {
	const users = app.findCollectionByNameOrId('users');
	const created = { type: 'autodate', name: 'created', onCreate: true };
	app.save(new Collection({
		type: 'base', name: 'fc_comments',
		fields: [
			{ type: 'text', name: 'lesson', required: true, max: 120 },                    // "<path>/<slug>"
			{ type: 'relation', name: 'user', required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true }, // deleting an account deletes its comments
			{ type: 'text', name: 'parent', max: 40 },                                      // id of the top-level comment (replies are 1 level)
			{ type: 'select', name: 'type', required: true, maxSelect: 1, values: ['question', 'experience', 'idea'] },
			{ type: 'text', name: 'body', required: true, max: 1000 },
			{ type: 'select', name: 'status', required: true, maxSelect: 1, values: ['pending', 'approved', 'hidden', 'reported'] },
			{ type: 'number', name: 'likes', min: 0 },
			{ type: 'number', name: 'reports', min: 0 },
			{ type: 'text', name: 'lang', max: 2 },
			created,
		],
		indexes: ['CREATE INDEX idx_fc_comments_lesson ON fc_comments (lesson, status)', 'CREATE INDEX idx_fc_comments_user ON fc_comments (user)'],
	}));
	app.save(new Collection({
		type: 'base', name: 'fc_comment_marks',   // one like / one report per (comment, user)
		fields: [
			{ type: 'text', name: 'comment', required: true, max: 40 },
			{ type: 'relation', name: 'user', required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
			{ type: 'select', name: 'kind', required: true, maxSelect: 1, values: ['like', 'report'] },
			created,
		],
		indexes: ['CREATE UNIQUE INDEX idx_fc_marks_uq ON fc_comment_marks (comment, user, kind)'],
	}));
}, (app) => {
	['fc_comment_marks', 'fc_comments'].forEach((n) => { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} });
});

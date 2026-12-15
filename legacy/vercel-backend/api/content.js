const { session, csrfOk, readJson, send } = require('../lib/auth');
const store = require('../lib/store');
const { clean } = require('../lib/schema');
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams;
      if (q.get('history') === '1') {
        if (!session(req)) return send(res, 401, { error: 'login' });
        return send(res, 200, { versions: (await store.versions()).map(v => ({ at: v.at })) });
      }
      if (q.get('restore')) {
        if (!session(req)) return send(res, 401, { error: 'login' });
        const v = (await store.versions()).find(x => String(x.at) === q.get('restore'));
        return v ? send(res, 200, { content: await store.readVersion(v), at: v.at }) : send(res, 404, { error: 'none' });
      }
      return send(res, 200, await store.load());
    }
    if (req.method === 'PUT') {
      if (!session(req)) return send(res, 401, { error: 'login' });
      if (!csrfOk(req)) return send(res, 403, { error: 'csrf' });
      const body = await readJson(req);
      const at = await store.save(clean(body.content));
      return send(res, 200, { ok: true, at });
    }
    send(res, 405, { error: 'method' });
  } catch (e) { send(res, e.code === 413 ? 413 : 500, { error: e.code === 413 ? 'too large' : 'server' }); }
};

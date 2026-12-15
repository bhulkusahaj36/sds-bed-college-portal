const { session, send } = require('../lib/auth');
module.exports = (req, res) => { const s = session(req); send(res, 200, s ? { loggedIn: true, id: s.id } : { loggedIn: false }); };

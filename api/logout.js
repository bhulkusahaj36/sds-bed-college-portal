const { clear, send } = require('../lib/auth');
module.exports = (req, res) => { clear(res); send(res, 200, { ok: true }); };

/** Consistent API envelope: { success, data, message, errors } */
const ok = (res, data = null, message = 'OK', status = 200, meta) =>
  res.status(status).json({ success: true, data, message, errors: null, ...(meta ? { meta } : {}) });

const created = (res, data = null, message = 'Created') => ok(res, data, message, 201);

const fail = (res, status, message, errors = null) =>
  res.status(status).json({ success: false, data: null, message, errors });

module.exports = { ok, created, fail };

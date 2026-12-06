const ApiError = require('../utils/ApiError');

/** validate(schema, 'body' | 'query' | 'params') using a zod schema. Replaces the value with the parsed (sanitized) data. */
const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return next(ApiError.badRequest(errors[0]?.message || 'Validation failed', errors));
    }
    // req.query is a getter in some setups; assign defensively
    if (source === 'query') {
      Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
    } else {
      req[source] = result.data;
    }
    next();
  };

module.exports = validate;

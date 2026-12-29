import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        const formatted = err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return next(
          new AppError(
            formatted[0]?.message || 'Invalid input provided.',
            400,
            'VALIDATION_ERROR',
            formatted
          )
        );
      }
      return next(err);
    }
  };
}

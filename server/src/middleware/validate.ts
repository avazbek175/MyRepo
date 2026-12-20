import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from '../utils/errors.js';

type Source = 'body' | 'query' | 'params';

function applyValidated(req: Request, source: Source, data: unknown) {
  // Express 5 exposes req.query via a getter, so assign through defineProperty.
  Object.defineProperty(req, source, { value: data, writable: true, configurable: true, enumerable: true });
}

/**
 * Validates and replaces a request part with the parsed (typed, coerced) result.
 * Unknown keys are stripped by Zod's default object behaviour.
 */
export function validate(schema: ZodTypeAny, source: Source = 'body'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const input: unknown = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
    const result = schema.safeParse(input ?? {});
    if (!result.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_';
        (fieldErrors[key] ??= []).push(issue.message);
      }
      const first = result.error.issues[0];
      const message = first ? `${first.path.join('.') || 'Request'}: ${first.message}` : 'Validation failed';
      return next(new AppError(400, 'VALIDATION_ERROR', message, { fieldErrors }));
    }
    applyValidated(req, source, result.data);
    next();
  };
}

/** Typed accessor for a request part that has been replaced by `validate`. */
export function validated<T>(req: Request, source: Source): T {
  return (source === 'body' ? req.body : source === 'query' ? req.query : req.params) as T;
}

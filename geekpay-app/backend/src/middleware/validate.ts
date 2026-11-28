import { type Request, type Response, type NextFunction } from 'express';
import { type AnyZodObject, ZodError } from 'zod';

export const validate
  = (schema: AnyZodObject) =>
    (req: Request, res: Response, next: NextFunction) => {
      try {
        schema.parse({
          params: req.params,
          query: req.query,
          body: req.body,
        });

        next();
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({
            errors: error.errors,
          });
        }

        next(error);
      }
    };

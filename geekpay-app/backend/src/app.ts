import { config as envConfig } from 'dotenv';

envConfig();

import express, { type NextFunction, type Request, type Response } from 'express';
import config from 'config';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import { INTERNAL_SERVER_ERROR } from './utils/helpers';
import { AppDataSource } from './utils/data-source';
import type AppError from './utils/appError';
import authRouter from './routes/auth.routes';
import invoiceRouter from './routes/invoices.routes';
import userRouter from './routes/user.routes';
import validateEnv from './utils/validateEnv';
import { startNearIntentsIndexer } from './services/near-intents-indexer.service';

Error.prepareStackTrace = (err, stack) => JSON.stringify({
  message: err.message,
  stack: stack.map(frame => ({
    file: frame.getFileName(),
    function: frame.getFunctionName(),
    column: frame.getColumnNumber(),
    line: frame.getLineNumber(),
  })),
});

export default AppDataSource.initialize()
  .then(async () => {
    // VALIDATE ENV
    validateEnv();

    const app = express();

    // MIDDLEWARE

    // 1. Body parser
    app.use(express.json({ limit: '10kb' }));

    // express.json only populates req.body when the request carries a JSON content type.
    // Express 4 left req.body as {} otherwise; Express 5 leaves it undefined, which turns
    // every unguarded `const { x } = req.body` into a 500. Restore the old invariant here
    // rather than at each of the ~70 call sites.
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.body ??= {};

      next();
    });

    // 2. Logger
    if (process.env.NODE_ENV === 'development') {
      app.use(morgan('dev'));
    }

    // 3. Cookie Parser
    app.use(cookieParser());

    // 4. Cors
    app.use(
      cors({
        origin: config.get<string>('origin'),
        credentials: true,
      }),
    );

    app.use(fileUpload({
      limits: { fileSize: 5 * 1024 * 1024 },
      useTempFiles: true,
      tempFileDir: '/tmp/',
    }));

    // ROUTES
    app.use('/api/auth', authRouter);
    app.use('/api/user', userRouter);
    app.use('/api/invoice', invoiceRouter);

    // HEALTH CHECKER
    app.get('/api/healthChecker', async (_, res: Response) => {
      const message = 'I\'m super healthy';

      res.status(200).json({
        status: 'success',
        message,
      });
    });

    // UNHANDLED ROUTE
    // path-to-regexp v8 rejects a bare '*'. '/{*splat}' is the replacement that still
    // matches the root path - '/*splat' does not, and would drop GET / into Express's
    // default HTML 404 instead of this JSON one.
    app.all('/{*splat}', (req: Request, res: Response) => res.status(404).json({
      status: 'error',
      message: 'Route not found',
    }));

    // GLOBAL ERROR HANDLER
    app.use(
      (error: AppError, req: Request, res: Response, next: NextFunction) => {
        console.error(error);

        // Express only treats a middleware as an error handler when it declares four
        // parameters. This one declared three, so it was never registered as one and
        // every next(err) in the app fell through to Express's default handler, which
        // answers with HTML and writes the stack trace into the body.
        if (res.headersSent) {
          return next(error);
        }

        // An operational AppError carries a message written for the caller (e.g. 1Click
        // rejecting an address); anything else is a plain Error or a body-parser error whose
        // internals must not leak - those keep the generic message.
        const statusCode = Number.isInteger(error.statusCode)
          && error.statusCode >= 100
          && error.statusCode <= 599
          ? error.statusCode
          : 500;

        res.status(statusCode).json({
          status: `${statusCode}`.startsWith('4') ? 'fail' : 'error',
          message: error.isOperational ? error.message : INTERNAL_SERVER_ERROR as string,
        });
      },
    );

    if (config.get<string>('env') !== 'test') {
      // The sweep is a safety net on top of the polling endpoint - the API must come up
      // even when its scheduler cannot (e.g. the pgboss schema is not creatable yet).
      try {
        await startNearIntentsIndexer();
      } catch (error) {
        console.error('[near-intents-indexer] failed to start', error);
      }

      const port = config.get<number>('port');
      app.listen(port);

      console.log(`Server started on port: ${port}`);
    }

    return app;
  })
  .catch(error => {
    console.error(error);

    // Nothing is listening yet at this point. Swallowing the error leaves the process to
    // exit 0, which reads as a clean shutdown to whatever supervises the container rather
    // than as a server that never came up.
    process.exit(1);
  });

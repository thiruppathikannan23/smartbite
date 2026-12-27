import { NextFunction, Request, RequestHandler, Response, Router } from 'express';

/** Express 4 ignores rejected promises. This router passes them to the error handler instead. */
export function asyncRouter(): Router {
  const router = Router();
  for (const method of ['get', 'post', 'patch'] as const) {
    const register = router[method].bind(router) as (path: string, ...handlers: RequestHandler[]) => Router;
    (router as any)[method] = (path: string, ...handlers: RequestHandler[]) =>
      register(
        path,
        ...handlers.map(
          (handler): RequestHandler =>
            async (req: Request, res: Response, next: NextFunction) => {
              try {
                await handler(req, res, next);
              } catch (err) {
                next(err);
              }
            }
        )
      );
  }
  return router;
}

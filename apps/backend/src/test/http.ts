import { Layer } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { AppRoutes } from "../app.ts";
import { DbLive } from "../shared/db/Db.ts";

/**
 * The whole application behind a web handler: contract, handlers, middleware and
 * database. Tests exercise the same assembly the server runs, so a wiring
 * mistake fails here rather than at boot.
 */
export const makeWebHandler = () =>
  HttpRouter.toWebHandler(AppRoutes.pipe(Layer.provideMerge(DbLive)), { disableLogger: true });

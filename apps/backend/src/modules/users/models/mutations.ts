import { Effect } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import { users } from "./schema.ts";
import type { NewUser, UserRow } from "./User.ts";

export const insertUser = (input: NewUser) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(users).values(input).returning());

    const user: UserRow | undefined = rows[0];

    if (user === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return user;
  });

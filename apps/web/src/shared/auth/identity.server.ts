import { getCookie } from "@tanstack/react-start/server";
import { defaultPersona, findPersona, type Persona } from "./personas";

/**
 * Who the console is acting as, resolved per request. A cookie set by the
 * persona switcher wins; otherwise it is the first fixture user.
 *
 * This is the whole of "authentication" for now. Replacing it with real
 * sessions is a change to this file and to the headers in `client.server.ts` —
 * the API contract never named either.
 */
export const resolveIdentity = (): Persona => {
  const cookie = Number(getCookie("demo_user_id"));

  return (Number.isSafeInteger(cookie) ? findPersona(cookie) : undefined) ?? defaultPersona;
};

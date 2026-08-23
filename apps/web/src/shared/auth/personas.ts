/**
 * Development identities, mirroring `bun run db:seed` in @repo/backend.
 *
 * There is no authentication yet: the console picks one of these and sends its
 * id in `x-user-id`, which the API's header stub accepts. Switching persona is
 * how the authorization rules get exercised — the same predicates from
 * @repo/policies drive what each of them is allowed to do.
 */
export const personas = [
  { userId: 901, label: "Alice", hint: "owner of acme" },
  { userId: 902, label: "Bob", hint: "admin at acme" },
  { userId: 903, label: "Carol", hint: "member at acme" },
  { userId: 905, label: "Eve", hint: "owner of globex" },
  { userId: 904, label: "Dave", hint: "no memberships" },
] as const;

export type Persona = (typeof personas)[number];

export const defaultPersona = personas[0];

export const findPersona = (userId: number): Persona | undefined =>
  personas.find((persona) => persona.userId === userId);

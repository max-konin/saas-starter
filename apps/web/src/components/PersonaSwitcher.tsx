import { NativeSelect } from "@chakra-ui/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { personas } from "../shared/auth/personas";

/**
 * Stands in for signing in. Writes the chosen fixture user to a cookie that the
 * server reads on the next request, then drops the whole query cache: every
 * answer in it was given to the previous identity, so all of it is refetched —
 * including which actions the policies allow.
 *
 * Disabled while that happens: a second switch mid-flight could land its round
 * trip out of order and leave the page showing one persona while the cookie
 * names another.
 */
export function PersonaSwitcher({ userId }: { userId: number }) {
  const queryClient = useQueryClient();
  const [switching, setSwitching] = useState(false);

  const handlePersonaChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    document.cookie = `demo_user_id=${event.target.value}; path=/; max-age=604800; samesite=lax`;
    setSwitching(true);
    queryClient.invalidateQueries().finally(() => setSwitching(false));
  };

  return (
    <NativeSelect.Root size="sm" width="auto" disabled={switching}>
      <NativeSelect.Field
        aria-label="Acting as"
        value={String(userId)}
        onChange={handlePersonaChange}
      >
        {personas.map((persona) => (
          <option key={persona.userId} value={persona.userId}>
            {persona.label} — {persona.hint}
          </option>
        ))}
      </NativeSelect.Field>
      <NativeSelect.Indicator />
    </NativeSelect.Root>
  );
}

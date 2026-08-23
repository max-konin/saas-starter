import { NativeSelect, Text } from "@chakra-ui/react";
import { useRouter } from "@tanstack/react-router";
import { personas } from "../shared/auth/personas";

/**
 * Stands in for signing in. Writes the chosen fixture user to a cookie that the
 * server reads on the next request, then re-runs the loaders so the whole page
 * reflects the new identity — including which actions the policies allow.
 */
export function PersonaSwitcher({ userId }: { userId: number }) {
  const router = useRouter();

  const handlePersonaChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    document.cookie = `demo_user_id=${event.target.value}; path=/; max-age=604800; samesite=lax`;
    void router.invalidate();
  };

  return (
    <NativeSelect.Root size="sm" width="auto">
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

export function PersonaHint() {
  return (
    <Text fontSize="xs" color="fg.muted">
      No authentication yet — the console sends this user id in a header.
    </Text>
  );
}

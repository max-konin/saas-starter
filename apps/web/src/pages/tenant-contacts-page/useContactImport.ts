import { isSettled } from "@repo/contracts/contacts/models";
import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { startImport } from "../../modules/contacts/functions";
import { contactKeys, importKeys, importQueryOptions } from "../../modules/contacts/queries";

const describeFailure = (cause: unknown): string =>
  cause instanceof Error ? cause.message : "The file could not be imported.";

/**
 * Uploading a file and then watching what becomes of it.
 *
 * The two halves are deliberately separate. Starting an import is a write that
 * finishes in milliseconds; the import itself takes as long as it takes, in
 * another process, and is read back through a query that polls until the API
 * reports it settled. The console never estimates progress — it asks.
 */
export function useContactImport(tenantId: string) {
  const queryClient = useQueryClient();
  const runStart = useServerFn(startImport);

  const [watchedId, setWatchedId] = useState<number | undefined>(undefined);

  const start = useMutation({
    // the file is read in the browser: server functions carry JSON, and this
    // keeps one transport for the whole console
    mutationFn: async (file: File) => runStart({ data: { tenantId, csv: await file.text() } }),
    onSuccess: (record) => setWatchedId(record.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: importKeys.all(tenantId) }),
  });

  const watched = useQuery({
    ...importQueryOptions(tenantId, watchedId ?? 0),
    queryFn: watchedId === undefined ? skipToken : importQueryOptions(tenantId, watchedId).queryFn,
  });

  const record = watchedId === undefined ? undefined : watched.data;
  const finished = record !== undefined && isSettled(record.status);

  // The rows appeared while the console was watching a status, so the table it
  // is sitting next to is now out of date. One invalidation when the import
  // settles, rather than on every poll.
  useEffect(() => {
    if (finished) {
      void queryClient.invalidateQueries({ queryKey: contactKeys.all(tenantId) });
    }
  }, [finished, queryClient, tenantId]);

  return {
    start: (file: File) => start.mutate(file),
    /** The import being watched, once one has been started in this session. */
    record,
    pending: start.isPending,
    error: start.error ? describeFailure(start.error) : undefined,
  };
}

import { queryOptions } from "@tanstack/react-query";
import { getServerInfo } from "./functions";

export const systemKeys = {
  serverInfo: ["server-info"] as const,
} as const;

/**
 * The shell's own data: who the console is acting as, and what the runtime
 * reports. It is a query like any other, so switching persona invalidates it
 * the same way a mutation invalidates a list.
 */
export const serverInfoQueryOptions = () =>
  queryOptions({
    queryKey: systemKeys.serverInfo,
    queryFn: () => getServerInfo(),
  });

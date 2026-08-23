import { createFileRoute } from "@tanstack/react-router";
import { loadTenants } from "../pages/tenants-page/loader";
import { TenantsPage } from "../pages/tenants-page/TenantsPage";

export const Route = createFileRoute("/")({
  // Per-route SSR mode. `true` is the default and is spelled out here as the
  // place each route makes the choice:
  //   true          — beforeLoad, loader and render all run on the server
  //   "data-only"   — loader runs on the server, the component renders in the
  //                   browser (for components that need the DOM to lay out)
  //   false         — neither runs on the server (browser-only state)
  ssr: true,
  // The loader is isomorphic; it primes the query cache through a server
  // function, which is not.
  loader: loadTenants,
  component: TenantsPage,
});

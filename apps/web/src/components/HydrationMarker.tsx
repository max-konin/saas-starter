import { useEffect } from "react";

/**
 * Marks the document as interactive: `<body data-hydrated="true">` appears once
 * React has hydrated and the handlers are attached.
 *
 * The pages are server-rendered, so their markup is clickable before any of it
 * does anything. Anything driving the app from outside — the e2e harness, a
 * synthetic monitor — needs a signal for that moment, and there is none in the
 * markup itself.
 *
 * The attribute is written from an effect rather than rendered, so the server
 * and client markup stay identical.
 */
export function HydrationMarker() {
  useEffect(() => {
    document.body.dataset.hydrated = "true";

    return () => {
      delete document.body.dataset.hydrated;
    };
  }, []);

  return null;
}

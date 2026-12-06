import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";

const attachAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { data } = await supabase.auth.getSession();
  return next({ headers: data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {} });
});

import { renderErrorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    const msg = (error as { message?: unknown } | null)?.message;
    const causeMsg = (error as { cause?: { message?: unknown } } | null)?.cause?.message;
    if (request?.signal?.aborted || msg === "aborted" || causeMsg === "aborted") {
      return new Response(null, { status: 499 });
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware],
}));

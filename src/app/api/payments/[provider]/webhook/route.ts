import { handleResult } from "../../handle";

export async function POST(req: Request, ctx: RouteContext<"/api/payments/[provider]/webhook">) {
  return handleResult(req, (await ctx.params).provider, "webhook");
}

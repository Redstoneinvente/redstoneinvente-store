import { handleResult } from "../../handle";

export async function POST(req: Request, ctx: RouteContext<"/api/payments/[provider]/return">) {
  return handleResult(req, (await ctx.params).provider, "return");
}
export async function GET(req: Request, ctx: RouteContext<"/api/payments/[provider]/return">) {
  return handleResult(req, (await ctx.params).provider, "return");
}

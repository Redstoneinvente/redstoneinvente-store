import { NextResponse, type NextRequest } from "next/server";
import { basicAuthOk } from "@/lib/admin-auth";

export function proxy(req: NextRequest) {
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12)
    return new NextResponse("Admin is disabled. Set ADMIN_PASSWORD (12+ characters).", { status: 503 });
  if (basicAuthOk(req.headers.get("authorization"))) return NextResponse.next();
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Redstoneinvente admin", charset="UTF-8"' },
  });
}

export const config = { matcher: ["/admin", "/admin/:path*"] };

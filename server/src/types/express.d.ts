import type { AccessTokenPayload } from "../shared/utils/token";
import type { TenantContext } from "../shared/utils/auth";

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth. */
      user?: AccessTokenPayload;
      /** Set by requireTenant. */
      tenant?: TenantContext;
    }
  }
}

export {};

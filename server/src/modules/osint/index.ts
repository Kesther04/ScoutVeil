import { Router } from "express";
import { requireAuth } from "../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../shared/middlewares/tenant.middleware";
import { sslRoutes } from "./ssl/ssl.routes";
import { subdomainRoutes } from "./subdomains/subdomain.routes";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.use("/subdomains", subdomainRoutes);
router.use("/ssl", sslRoutes);

export { router as osintRoutes };

import { Router } from "express";
import { requireAuth } from "../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../shared/middlewares/tenant.middleware";
import { dnsRoutes } from "./dns/dns.routes";
import { sslRoutes } from "./ssl/ssl.routes";
import { subdomainRoutes } from "./subdomains/subdomain.routes";
import { techStackRoutes } from "./techstack/techstack.routes";
import { waybackRoutes } from "./wayback/wayback.routes";
import { whoisRoutes } from "./whois/whois.routes";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.use("/subdomains", subdomainRoutes);
router.use("/ssl", sslRoutes);
router.use("/dns", dnsRoutes);
router.use("/whois", whoisRoutes);
router.use("/wayback", waybackRoutes);
router.use("/techstack", techStackRoutes);

export { router as osintRoutes };

import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { subdomainController } from "./subdomain.controller";

const router = Router();

router.get("/", asyncHandler(subdomainController.list));

export { router as subdomainRoutes };

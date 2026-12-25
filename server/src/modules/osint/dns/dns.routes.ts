import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { dnsController } from "./dns.controller";

const router = Router();

router.get("/", asyncHandler(dnsController.list));

export { router as dnsRoutes };

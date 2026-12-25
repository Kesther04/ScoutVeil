import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { whoisController } from "./whois.controller";

const router = Router();

router.get("/", asyncHandler(whoisController.list));

export { router as whoisRoutes };

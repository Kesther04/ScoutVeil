import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { sslController } from "./ssl.controller";

const router = Router();

router.get("/", asyncHandler(sslController.list));

export { router as sslRoutes };

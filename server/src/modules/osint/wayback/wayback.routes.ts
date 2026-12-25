import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { waybackController } from "./wayback.controller";

const router = Router();

router.get("/", asyncHandler(waybackController.list));
router.get("/:id/comparison", asyncHandler(waybackController.compare));

export { router as waybackRoutes };

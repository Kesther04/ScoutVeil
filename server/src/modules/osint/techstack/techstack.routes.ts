import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { techStackController } from "./techstack.controller";

const router = Router();

router.get("/", asyncHandler(techStackController.list));

export { router as techStackRoutes };

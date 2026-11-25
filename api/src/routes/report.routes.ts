import { Router } from 'express';
import * as controller from '../controllers/report.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { authorize } from '../middlewares/authorize';

export const reportRouter = Router();

reportRouter.use(auth, authorize('ADMIN'));

reportRouter.get('/summary', asyncHandler(controller.summary));
reportRouter.get('/waste-types', asyncHandler(controller.byWasteType));
reportRouter.get('/areas', asyncHandler(controller.areas));

export const publicRouter = Router();
publicRouter.get('/stats', asyncHandler(controller.publicStats));

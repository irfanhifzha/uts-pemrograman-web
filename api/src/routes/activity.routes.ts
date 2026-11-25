import { Router } from 'express';
import {
  createActivitySchema,
  listActivitiesQuery,
  updateActivitySchema,
} from '@rekampilah/shared';
import * as controller from '../controllers/activity.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';

export const activityRouter = Router();

activityRouter.use(auth, authorize('PETUGAS', 'ADMIN'));

activityRouter.get('/', validate({ query: listActivitiesQuery }), asyncHandler(controller.list));
activityRouter.post('/', validate({ body: createActivitySchema }), asyncHandler(controller.create));
activityRouter.patch('/:id', validate({ body: updateActivitySchema }), asyncHandler(controller.update));
activityRouter.delete('/:id', authorize('ADMIN'), asyncHandler(controller.remove));

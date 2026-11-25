import { Router } from 'express';
import {
  approvePickupSchema,
  completePickupSchema,
  createPickupSchema,
  listPickupsQuery,
  rejectPickupSchema,
} from '@rekampilah/shared';
import * as controller from '../controllers/pickup.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';

export const pickupRouter = Router();

pickupRouter.use(auth);

pickupRouter.get('/', validate({ query: listPickupsQuery }), asyncHandler(controller.list));
pickupRouter.post(
  '/',
  authorize('NASABAH'),
  validate({ body: createPickupSchema }),
  asyncHandler(controller.create),
);
pickupRouter.get('/:id', asyncHandler(controller.detail));
pickupRouter.post(
  '/:id/approve',
  authorize('PETUGAS', 'ADMIN'),
  validate({ body: approvePickupSchema }),
  asyncHandler(controller.approve),
);
pickupRouter.post(
  '/:id/reject',
  authorize('PETUGAS', 'ADMIN'),
  validate({ body: rejectPickupSchema }),
  asyncHandler(controller.reject),
);
pickupRouter.post('/:id/cancel', authorize('NASABAH', 'ADMIN'), asyncHandler(controller.cancel));
pickupRouter.post(
  '/:id/complete',
  authorize('PETUGAS', 'ADMIN'),
  validate({ body: completePickupSchema }),
  asyncHandler(controller.complete),
);

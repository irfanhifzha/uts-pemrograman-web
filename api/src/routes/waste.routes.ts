import { Router } from 'express';
import {
  createWastePriceSchema,
  createWasteTypeSchema,
  listWasteTypesQuery,
  updateWasteTypeSchema,
} from '@rekampilah/shared';
import * as controller from '../controllers/waste.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';

export const wasteRouter = Router();

wasteRouter.use(auth);

wasteRouter.get('/', validate({ query: listWasteTypesQuery }), asyncHandler(controller.list));
wasteRouter.post(
  '/',
  authorize('ADMIN'),
  validate({ body: createWasteTypeSchema }),
  asyncHandler(controller.create),
);
wasteRouter.get('/:id', asyncHandler(controller.detail));
wasteRouter.patch(
  '/:id',
  authorize('ADMIN'),
  validate({ body: updateWasteTypeSchema }),
  asyncHandler(controller.update),
);
wasteRouter.get('/:id/prices', asyncHandler(controller.listPrices));
wasteRouter.post(
  '/:id/prices',
  authorize('ADMIN'),
  validate({ body: createWastePriceSchema }),
  asyncHandler(controller.createPrice),
);

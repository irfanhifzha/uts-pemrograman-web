import { Router } from 'express';
import { createDepositSchema, listDepositsQuery, voidDepositSchema } from '@rekampilah/shared';
import * as controller from '../controllers/deposit.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';

export const depositRouter = Router();

depositRouter.use(auth);

depositRouter.get('/', validate({ query: listDepositsQuery }), asyncHandler(controller.list));
depositRouter.post(
  '/',
  authorize('PETUGAS', 'ADMIN'),
  validate({ body: createDepositSchema }),
  asyncHandler(controller.create),
);
depositRouter.get('/:id', asyncHandler(controller.detail));
depositRouter.post(
  '/:id/void',
  authorize('PETUGAS', 'ADMIN'),
  validate({ body: voidDepositSchema }),
  asyncHandler(controller.voidDeposit),
);

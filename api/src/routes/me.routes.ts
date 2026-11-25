import { Router } from 'express';
import { z } from 'zod';
import { listDepositsQuery } from '@rekampilah/shared';
import * as controller from '../controllers/deposit.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const meRouter = Router();

meRouter.use(auth);

meRouter.get('/balance', asyncHandler(controller.meBalance));
meRouter.get('/ledger', validate({ query: pageQuery }), asyncHandler(controller.meLedger));
meRouter.get('/deposits', validate({ query: listDepositsQuery }), asyncHandler(controller.meDeposits));

import { Router } from 'express';
import { meDepositsQuery, meLedgerQuery } from '@rekampilah/shared';
import * as controller from '../controllers/deposit.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

export const meRouter = Router();

meRouter.use(auth);

meRouter.get('/balance', asyncHandler(controller.meBalance));
meRouter.get('/ledger', validate({ query: meLedgerQuery }), asyncHandler(controller.meLedger));
meRouter.get('/deposits', validate({ query: meDepositsQuery }), asyncHandler(controller.meDeposits));

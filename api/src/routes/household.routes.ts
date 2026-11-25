import { Router } from 'express';
import {
  createHouseholdSchema,
  listHouseholdsQuery,
  listSortingQuery,
  updateHouseholdSchema,
  upsertSortingSchema,
} from '@rekampilah/shared';
import * as controller from '../controllers/household.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';

export const householdRouter = Router();

householdRouter.use(auth, authorize('PETUGAS', 'ADMIN'));

householdRouter.get('/', validate({ query: listHouseholdsQuery }), asyncHandler(controller.list));
householdRouter.post('/', validate({ body: createHouseholdSchema }), asyncHandler(controller.create));
householdRouter.get('/:id', asyncHandler(controller.detail));
householdRouter.patch('/:id', validate({ body: updateHouseholdSchema }), asyncHandler(controller.update));

export const sortingRouter = Router();

sortingRouter.use(auth, authorize('PETUGAS', 'ADMIN'));

sortingRouter.get('/summary', asyncHandler(controller.sortingSummary));
sortingRouter.get('/', validate({ query: listSortingQuery }), asyncHandler(controller.listSorting));
sortingRouter.put('/', validate({ body: upsertSortingSchema }), asyncHandler(controller.upsertSorting));

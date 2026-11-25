import { Router } from 'express';
import { z } from 'zod';
import * as userService from '../services/user.service';
import { asyncHandler } from '../utils/asyncHandler';
import { auth } from '../middlewares/auth';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['ADMIN', 'PETUGAS', 'NASABAH']).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const statusBody = z.object({ status: z.enum(['ACTIVE', 'INACTIVE']) });

export const userRouter = Router();

userRouter.use(auth, authorize('PETUGAS', 'ADMIN'));

userRouter.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const result = await userService.list(req.query as never);
  res.json(result);
}));

userRouter.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate({ body: statusBody }),
  asyncHandler(async (req, res) => {
    const data = await userService.updateStatus(req.params.id!, req.body.status, req.user!.id);
    res.json({ data });
  }),
);

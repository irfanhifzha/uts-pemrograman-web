import { Router } from 'express';
import { loginSchema, registerSchema } from '@rekampilah/shared';
import * as controller from '../controllers/auth.controller';
import { asyncHandler } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { auth } from '../middlewares/auth';
import { loginLimiter, registerLimiter } from '../middlewares/rateLimit';

export const authRouter = Router();

authRouter.post('/register', registerLimiter, validate({ body: registerSchema }), asyncHandler(controller.register));
authRouter.post('/login', loginLimiter, validate({ body: loginSchema }), asyncHandler(controller.login));
authRouter.post('/refresh', asyncHandler(controller.refresh));
authRouter.post('/logout', auth, asyncHandler(controller.logout));
authRouter.get('/me', auth, asyncHandler(controller.me));

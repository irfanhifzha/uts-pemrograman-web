import { Router } from 'express';
import { healthRouter } from './health';
import { authRouter } from './auth.routes';
import { wasteRouter } from './waste.routes';
import { depositRouter } from './deposit.routes';
import { meRouter } from './me.routes';
import { pickupRouter } from './pickup.routes';
import { householdRouter, sortingRouter } from './household.routes';
import { activityRouter } from './activity.routes';
import { publicRouter, reportRouter } from './report.routes';
import { userRouter } from './user.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/waste-types', wasteRouter);
apiRouter.use('/deposits', depositRouter);
apiRouter.use('/me', meRouter);
apiRouter.use('/pickups', pickupRouter);
apiRouter.use('/households', householdRouter);
apiRouter.use('/sorting-records', sortingRouter);
apiRouter.use('/activities', activityRouter);
apiRouter.use('/reports', reportRouter);
apiRouter.use('/public', publicRouter);
apiRouter.use('/users', userRouter);

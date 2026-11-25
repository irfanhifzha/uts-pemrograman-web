import { Router } from 'express';
import { prisma } from '../config/prisma';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ data: { status: 'ok', db: 'up', time: new Date().toISOString() } });
  } catch {
    res.status(503).json({ data: { status: 'degraded', db: 'down' } });
  }
});

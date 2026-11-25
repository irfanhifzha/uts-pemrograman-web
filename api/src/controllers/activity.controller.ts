import type { Request, Response } from 'express';
import * as activityService from '../services/activity.service';

export async function list(req: Request, res: Response) {
  const result = await activityService.list(req.query as never);
  res.json(result);
}

export async function create(req: Request, res: Response) {
  const data = await activityService.create(req.body, req.user!.id);
  res.status(201).json({ data });
}

export async function update(req: Request, res: Response) {
  const data = await activityService.update(req.params.id!, req.body, req.user!);
  res.json({ data });
}

export async function remove(req: Request, res: Response) {
  await activityService.remove(req.params.id!);
  res.status(204).send();
}

import type { Request, Response } from 'express';
import * as householdService from '../services/household.service';
import * as sortingService from '../services/sorting.service';

export async function list(req: Request, res: Response) {
  const result = await householdService.list(req.query as never);
  res.json(result);
}

export async function detail(req: Request, res: Response) {
  const data = await householdService.detail(req.params.id!);
  res.json({ data });
}

export async function create(req: Request, res: Response) {
  const data = await householdService.create(req.body);
  res.status(201).json({ data });
}

export async function update(req: Request, res: Response) {
  const data = await householdService.update(req.params.id!, req.body);
  res.json({ data });
}

export async function upsertSorting(req: Request, res: Response) {
  const data = await sortingService.upsert(req.body, req.user!.id);
  res.json({ data });
}

export async function listSorting(req: Request, res: Response) {
  const result = await sortingService.list(req.query as never);
  res.json(result);
}

export async function sortingSummary(req: Request, res: Response) {
  const now = new Date();
  const period =
    (req.query.period as string | undefined) ??
    `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const data = await sortingService.summary(period);
  res.json({ data: { period, areas: data } });
}

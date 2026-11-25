import type { Request, Response } from 'express';
import * as pickupService from '../services/pickup.service';

export async function create(req: Request, res: Response) {
  const data = await pickupService.create(req.user!.id, req.body);
  res.status(201).json({ data });
}

export async function list(req: Request, res: Response) {
  const result = await pickupService.list(req.query as never, req.user!);
  res.json(result);
}

export async function detail(req: Request, res: Response) {
  const data = await pickupService.detail(req.params.id!, req.user!);
  res.json({ data });
}

export async function approve(req: Request, res: Response) {
  const data = await pickupService.approve(req.params.id!, req.body);
  res.json({ data });
}

export async function reject(req: Request, res: Response) {
  const data = await pickupService.reject(req.params.id!, req.body.reason);
  res.json({ data });
}

export async function cancel(req: Request, res: Response) {
  const data = await pickupService.cancel(req.params.id!, req.user!);
  res.json({ data });
}

export async function complete(req: Request, res: Response) {
  const result = await pickupService.complete(req.params.id!, req.body.items, req.user!);
  res.json({ data: result });
}

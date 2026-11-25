import type { Request, Response } from 'express';
import * as wasteService from '../services/waste.service';

export async function list(req: Request, res: Response) {
  const result = await wasteService.list(req.query as never);
  res.json(result);
}

export async function detail(req: Request, res: Response) {
  const data = await wasteService.detail(req.params.id!);
  res.json({ data });
}

export async function create(req: Request, res: Response) {
  const data = await wasteService.create(req.body);
  res.status(201).json({ data });
}

export async function update(req: Request, res: Response) {
  const data = await wasteService.update(req.params.id!, req.body);
  res.json({ data });
}

export async function listPrices(req: Request, res: Response) {
  const data = await wasteService.listPrices(req.params.id!);
  res.json({ data });
}

export async function createPrice(req: Request, res: Response) {
  const created = await wasteService.createPrice(req.params.id!, req.body);
  res.status(201).json({
    data: {
      id: created.id,
      pricePerKg: Number(created.pricePerKg),
      effectiveFrom: created.effectiveFrom.toISOString().slice(0, 10),
    },
  });
}

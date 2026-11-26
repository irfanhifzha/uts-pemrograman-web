import type { Request, Response } from 'express';
import * as depositService from '../services/deposit.service';

export async function create(req: Request, res: Response) {
  const data = await depositService.create(req.body, req.user!.id);
  res.status(201).json({ data });
}

export async function list(req: Request, res: Response) {
  const result = await depositService.list(req.query as never, req.user!);
  res.json(result);
}

export async function detail(req: Request, res: Response) {
  const data = await depositService.detail(req.params.id!, req.user!);
  res.json({ data });
}

export async function voidDeposit(req: Request, res: Response) {
  const data = await depositService.voidDeposit(req.params.id!, req.body.reason, req.user!);
  res.json({ data });
}

export async function meBalance(req: Request, res: Response) {
  const data = await depositService.meBalance(req.user!.id);
  res.json({ data });
}

export async function meLedger(req: Request, res: Response) {
  const result = await depositService.meLedger(req.user!.id, req.query as never);
  res.json(result);
}

export async function meDeposits(req: Request, res: Response) {
  const { nasabahId: _ignored, ...query } = req.query as Record<string, unknown>;
  const result = await depositService.list(query as never, {
    id: req.user!.id,
    role: 'NASABAH',
  });
  res.json(result);
}

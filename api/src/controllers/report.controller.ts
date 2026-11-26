import type { Request, Response } from 'express';
import * as reportService from '../services/report.service';
import * as publicService from '../services/public.service';

export async function summary(req: Request, res: Response) {
  const data = await reportService.summary({
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
  });
  res.json({ data });
}

export async function byWasteType(req: Request, res: Response) {
  const data = await reportService.byWasteType({
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
  });
  res.json({ data });
}

export async function areas(req: Request, res: Response) {
  const data = await reportService.areas(req.query.period as string | undefined);
  res.json({ data });
}

export async function publicStats(_req: Request, res: Response) {
  const data = await publicService.stats();
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.json({ data });
}

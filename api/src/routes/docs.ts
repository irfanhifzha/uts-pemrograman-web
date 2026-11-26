import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

function loadOpenApiSpec() {
  const candidates = [
    resolve(process.cwd(), '..', 'docs', 'openapi.yaml'),
    resolve(process.cwd(), 'docs', 'openapi.yaml'),
  ];
  const specPath = candidates.find((candidate) => existsSync(candidate));

  if (!specPath) {
    throw new Error('docs/openapi.yaml tidak ditemukan');
  }

  return parse(readFileSync(specPath, 'utf8')) as Record<string, unknown>;
}

export const docsRouter = Router();

docsRouter.use('/', swaggerUi.serve, swaggerUi.setup(loadOpenApiSpec()));

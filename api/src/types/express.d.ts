import type { Logger } from 'pino';
import type { Role } from '@rekampilah/shared';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: Role;
      };
      log?: Logger;
    }
  }
}

export {};

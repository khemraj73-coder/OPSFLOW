import { Request } from 'express';
import { AuthenticatedPrincipal, TenantContext } from './auth.types';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedPrincipal;
  tenantContext?: TenantContext;
}

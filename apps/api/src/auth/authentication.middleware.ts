import {
  HttpException,
  Injectable,
  NestMiddleware,
} from '@nestjs/common';
import { NextFunction, Response } from 'express';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedRequest } from './authenticated-request';
import { OidcAccessTokenVerifier } from './oidc-access-token-verifier';

@Injectable()
export class AuthenticationMiddleware implements NestMiddleware {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenVerifier: OidcAccessTokenVerifier,
  ) {}

  async use(
    request: AuthenticatedRequest,
    response: Response,
    next: NextFunction,
  ): Promise<void> {
    const authorization = request.headers.authorization;
    if (authorization === undefined) {
      next();
      return;
    }

    const match = /^Bearer ([^\s]+)$/i.exec(authorization);
    const token = match?.[1];
    if (!token) {
      response.status(401).json({
        statusCode: 401,
        message: 'Invalid authentication credentials',
      });
      return;
    }

    try {
      const claims = await this.tokenVerifier.verifyAccessToken(token);
      const authSubject = `${claims.issuer}|${claims.subject}`;
      if (authSubject.length > 255) {
        response.status(401).json({
          statusCode: 401,
          message: 'Invalid authentication credentials',
        });
        return;
      }
      const user = await this.prisma.user.findUnique({
        where: { authSubject },
        select: { id: true, status: true },
      });
      if (!user || user.status !== 'active') {
        response.status(401).json({
          statusCode: 401,
          message: 'Invalid authentication credentials',
        });
        return;
      }
      request.user = { userId: user.id, authSubject };
      next();
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : 503;
      response.status(status).json({
        statusCode: status,
        message:
          status === 503
            ? 'Authentication service is temporarily unavailable'
            : 'Invalid authentication credentials',
      });
    }
  }
}

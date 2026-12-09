import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthContextService } from '../auth/auth-context.service';
import { DatabaseService } from '../../database/database.service';

interface NotificationPayload {
  id: string;
  institutionId: string | null;
  accountId: string;
  type: string;
  title: string;
  body: string | null;
  data: Record<string, any>;
  referenceType: string | null;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

/**
 * Realtime notification fan-out. The previous SMCE gateway trusted a
 * client-supplied `{ userId }`; here the handshake JWT is verified locally and
 * room membership is derived server-side only.
 */
@WebSocketGateway({
  namespace: '/notifications',
  cors: { origin: true, credentials: true },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly authContext: AuthContextService,
    private readonly db: DatabaseService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = this.extractToken(client);
      if (!token) throw new Error('Missing token');
      const claims = await this.authContext.verifyToken(token);
      const accountId = claims.sub;
      if (!accountId) throw new Error('Token has no subject');

      const requestedInstitutionId =
        (client.handshake.auth?.institutionId as string | undefined) ??
        (client.handshake.headers['x-institution-id'] as string | undefined) ??
        null;

      let institutionId: string | null = null;
      if (requestedInstitutionId) {
        const membership = await this.db.maybeOne(
          `select 1 from core.institution_memberships
            where institution_id = $1 and account_id = $2 and status = 'active'`,
          [requestedInstitutionId, accountId],
        );
        if (!membership) throw new Error('No active membership');
        institutionId = requestedInstitutionId;
      }

      client.data.accountId = accountId;
      client.data.institutionId = institutionId;
      await client.join(`account:${accountId}`);
      if (institutionId) await client.join(`institution:${institutionId}`);

      client.emit('authenticated', { accountId, institutionId });
    } catch (error) {
      this.logger.debug(
        `Rejected notification socket: ${(error as Error).message}`,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Notification socket disconnected: ${client.id}`);
  }

  notifyAccount(accountId: string, payload: NotificationPayload) {
    this.server?.to(`account:${accountId}`).emit('notification', payload);
  }

  notifyInstitution(institutionId: string, payload: NotificationPayload) {
    // Institution rooms are only joined after a verified active membership.
    this.server
      ?.to(`institution:${institutionId}`)
      .emit('notification', payload);
  }

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.replace(/^Bearer\s+/i, '').trim();
    }
    const header = client.handshake.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice(7).trim();
    }
    return null;
  }
}

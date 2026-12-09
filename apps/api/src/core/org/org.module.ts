import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { GrantsController } from './grants.controller';
import { GrantsService } from './grants.service';
import { InstitutionsController } from './institutions.controller';
import { InstitutionsService } from './institutions.service';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { MembersController, UsersAliasController } from './members.controller';
import { MembersService } from './members.service';
import { StructureController } from './structure.controller';
import { StructureService } from './structure.service';

@Module({
  imports: [AuditModule],
  controllers: [
    InstitutionsController,
    StructureController,
    MembersController,
    UsersAliasController,
    InvitationsController,
    GrantsController,
  ],
  providers: [
    InstitutionsService,
    StructureService,
    MembersService,
    InvitationsService,
    GrantsService,
  ],
  exports: [StructureService, MembersService],
})
export class OrgModule {}

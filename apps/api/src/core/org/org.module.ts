import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import {
  CreatorPermissionsLegacyController,
  GrantsController,
} from './grants.controller';
import { GrantsService } from './grants.service';
import { InstitutionsController } from './institutions.controller';
import { InstitutionsService } from './institutions.service';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { MembersController, UsersAliasController } from './members.controller';
import { MembersService } from './members.service';
import {
  SignaturesController,
  SignaturesLegacyController,
} from './signatures.controller';
import { SignaturesService } from './signatures.service';
import { UsersLegacyController } from './users-legacy.controller';
import { InstitutionsLegacyController } from './institutions-legacy.controller';
import { InviteLinkLegacyController } from './invite-link-legacy.controller';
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
    CreatorPermissionsLegacyController,
    SignaturesController,
    SignaturesLegacyController,
    UsersLegacyController,
    InstitutionsLegacyController,
    InviteLinkLegacyController,
  ],
  providers: [
    InstitutionsService,
    StructureService,
    MembersService,
    InvitationsService,
    GrantsService,
    SignaturesService,
  ],
  exports: [StructureService, MembersService],
})
export class OrgModule {}

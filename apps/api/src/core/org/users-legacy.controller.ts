import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MembersService } from './members.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

function isPrincipalLike(user: AuthUser): boolean {
  return (
    user.designationCode === 'PRINCIPAL' ||
    user.designationName === 'PRINCIPAL' ||
    user.roleName === 'PRINCIPAL'
  );
}

function mapRow(row: any) {
  return {
    ...row,
    id: row.account_id ?? row.id,
    name: row.full_name ?? row.name ?? null,
  };
}

/**
 * Legacy att-app-smce user routes (`/users/*`) delegating to the Selaura
 * org members service. Signature routes live in `SignaturesLegacyController`.
 */
@ApiTags('users-legacy')
@ApiBearerAuth()
@Controller('users')
export class UsersLegacyController {
  constructor(private readonly members: MembersService) {}

  @Get()
  async findAll(@CurrentUser() user: AuthUser) {
    const caps = user.capabilities ?? [];
    const canList =
      caps.includes(CAPABILITIES.ORG_USERS_MANAGE) ||
      caps.includes(CAPABILITIES.STAFF_PII_EDIT) ||
      (user.permissions ?? []).includes('USER_MANAGE') ||
      (user.permissions ?? []).includes('STAFF_PROFILE_EDIT');
    if (!canList) {
      throw new ForbiddenException(
        'Insufficient permissions. Required: USER_MANAGE',
      );
    }
    const result: any = await this.members.list(user, { limit: 500 });
    return (result.data ?? []).map(mapRow);
  }

  @Get('search')
  async search(
    @Query('q') q: string,
    @CurrentUser() user: AuthUser,
  ) {
    const result: any = await this.members.list(user, {
      search: q || '',
      limit: 500,
    });
    return (result.data ?? []).map(mapRow);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const membershipId = await this.members.resolveMembershipId(
      user.institutionId!,
      id,
    );
    const result: any = await this.members.get(user, membershipId);
    return { ...result, id: result.account_id ?? id };
  }

  @Post(':id/profile')
  @HttpCode(HttpStatus.OK)
  async updateProfile(
    @Param('id') id: string,
    @Body()
    dto: {
      accountNumber?: string;
      bankAccountNo?: string;
      panNumber?: string;
      aadhaarNumber?: string;
      address?: string;
      scaleOfPay?: string;
    },
    @CurrentUser() user: AuthUser,
  ) {
    const canEdit =
      isPrincipalLike(user) ||
      (user.capabilities ?? []).includes(CAPABILITIES.STAFF_PII_EDIT) ||
      (user.permissions ?? []).includes('STAFF_PROFILE_EDIT');
    if (!canEdit) {
      throw new ForbiddenException(
        'Only the Principal, Accounts Department or authorised staff can edit member details. ' +
          'To change your details, contact the App Admin, Principal or Accounts Department ' +
          '(finance-related changes: Accounts Department).',
      );
    }
    const membershipId = await this.members.resolveMembershipId(
      user.institutionId!,
      id,
    );
    return this.members.upsertHrProfile(user, membershipId, {
      bankAccountNo: dto.bankAccountNo ?? dto.accountNumber,
      panNumber: dto.panNumber,
      aadhaarNumber: dto.aadhaarNumber,
      address: dto.address,
      scaleOfPay: dto.scaleOfPay,
      signatureS3Key: undefined,
    } as any);
  }
}

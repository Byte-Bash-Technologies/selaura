import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AuthUser } from '../interfaces/auth-user.interface';
import { LegacyRole } from '../../core/auth/designations.constants';

/**
 * Bridge helpers for code ported from the legacy Edumind backend, which
 * authorised by `user.role` ('super_admin' | 'institution' | 'admin' |
 * 'teacher' | 'student') over `public.users`. Selaura's canonical model is
 * persona + capabilities; `AuthUser.legacyRole` (and its `role` alias)
 * already carries the Edumind-compatible value (see
 * designations.constants.ts), so ported services check through here.
 */
export function legacyRoleOf(user: AuthUser): LegacyRole | null {
  return (user.legacyRole ?? user.role ?? null) as LegacyRole | null;
}

export function isPlatformAdminUser(user: AuthUser): boolean {
  return user.isPlatformAdmin || legacyRoleOf(user) === 'super_admin';
}

export function isInstitutionAdminUser(user: AuthUser): boolean {
  const role = legacyRoleOf(user);
  return (
    isPlatformAdminUser(user) ||
    role === 'institution' ||
    role === 'admin' ||
    user.persona === 'institution_owner'
  );
}

export function isTeacherUser(user: AuthUser): boolean {
  return (
    legacyRoleOf(user) === 'teacher' || user.persona === 'teaching_staff'
  );
}

export function isStudentUser(user: AuthUser): boolean {
  return legacyRoleOf(user) === 'student' || user.persona === 'student';
}

/** Active institution for tenant-scoped queries. Platform admins may pass
 *  an explicit institution id (Edumind super-admin flows). */
export function institutionIdOf(user: AuthUser, explicit?: string | null): string {
  const institutionId = explicit ?? user.institutionId ?? null;
  if (!institutionId) {
    if (isPlatformAdminUser(user)) return '';
    throw new BadRequestException('An active institution is required');
  }
  return institutionId;
}

export function assertTeacher(user: AuthUser): void {
  if (!isTeacherUser(user) && !isInstitutionAdminUser(user)) {
    throw new ForbiddenException('Teacher access required');
  }
}

export function assertStudent(user: AuthUser): void {
  if (!isStudentUser(user) && !isInstitutionAdminUser(user)) {
    throw new ForbiddenException('Student access required');
  }
}

export function assertAdminLike(user: AuthUser): void {
  if (!isInstitutionAdminUser(user)) {
    throw new ForbiddenException('Admin access required');
  }
}

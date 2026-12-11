import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

/**
 * Member signature images, ported from att-app-smce (`UsersService` +
 * `SignatureStorageService`) to Supabase Storage. Object key:
 * `<institutionId>/signatures/<barcode>_signature.<ext>` in the signatures
 * bucket; the key is stored on `core.staff_hr_profiles.signature_s3_key`.
 * The `:id` path param accepts an account id or a membership id.
 */
@Injectable()
export class SignaturesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly supabase: SupabaseService,
  ) {}

  private isPrincipalLike(user: AuthUser): boolean {
    return (
      user.designationCode === 'PRINCIPAL' ||
      user.designationName === 'PRINCIPAL' ||
      user.roleName === 'PRINCIPAL'
    );
  }

  private extensionForMime(contentType: string): string {
    const ct = (contentType || '').toLowerCase();
    if (ct.includes('png')) return 'png';
    if (ct.includes('jpeg') || ct.includes('jpg')) return 'jpg';
    throw new BadRequestException(
      'Signature must be an image/png or image/jpeg upload',
    );
  }

  private async loadTarget(targetId: string, institutionId: string) {
    const row = await this.db.maybeOne<any>(
      `SELECT m.account_id, m.id AS membership_id, m.institution_id,
              m.department_id, m.barcode_value, hr.signature_s3_key
       FROM core.institution_memberships m
       LEFT JOIN core.staff_hr_profiles hr
              ON hr.account_id = m.account_id AND hr.institution_id = m.institution_id
       WHERE m.institution_id = $2::uuid AND (m.account_id = $1::uuid OR m.id = $1::uuid)
       LIMIT 1`,
      [targetId, institutionId],
    );
    if (!row) {
      throw new NotFoundException('User not found');
    }
    return row;
  }

  private ensureSelfOrPrincipal(requester: AuthUser, target: any, verb: string) {
    if (requester.id !== target.account_id && !this.isPrincipalLike(requester)) {
      throw new ForbiddenException(
        `Only the member or the Principal can ${verb} a signature`,
      );
    }
  }

  private buildKey(target: any, ext: string): string {
    const barcode = (target.barcode_value || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!barcode) {
      throw new BadRequestException(
        'Member has no barcode value — a signature cannot be filed for them',
      );
    }
    return `${target.institution_id}/signatures/${barcode}_signature.${ext}`;
  }

  async getSignatureUploadUrl(
    requester: AuthUser,
    targetId: string,
    contentType: string,
  ) {
    const target = await this.loadTarget(targetId, requester.institutionId!);
    this.ensureSelfOrPrincipal(requester, target, 'upload');
    const ext = this.extensionForMime(contentType);
    const objectKey = this.buildKey(target, ext);
    const upload = await this.supabase.createSignedUpload(
      this.supabase.signaturesBucket(),
      objectKey,
      true,
    );
    return {
      uploadUrl: upload.signedUrl,
      token: upload.token,
      objectKey,
      expiresIn: 900,
    };
  }

  async confirmSignature(
    requester: AuthUser,
    targetId: string,
    objectKey: string,
  ) {
    const target = await this.loadTarget(targetId, requester.institutionId!);
    this.ensureSelfOrPrincipal(requester, target, 'save');

    const prefix = `${target.institution_id}/signatures/`;
    const safeBarcode = (target.barcode_value || '').replace(
      /[^A-Za-z0-9_-]/g,
      '',
    );
    if (
      !objectKey.startsWith(prefix) ||
      !new RegExp(`^${safeBarcode}_signature\\.(png|jpg|jpeg)$`, 'i').test(
        objectKey.slice(prefix.length),
      )
    ) {
      throw new BadRequestException('Invalid signature object key for this member');
    }

    const exists = await this.supabase.objectExists(
      this.supabase.signaturesBucket(),
      objectKey,
    );
    if (!exists) {
      throw new BadRequestException(
        'Signature object not found in storage — upload it first, then confirm',
      );
    }

    await this.db.query(
      `INSERT INTO core.staff_hr_profiles (institution_id, account_id, signature_s3_key)
       VALUES ($1::uuid, $2::uuid, $3)
       ON CONFLICT (institution_id, account_id)
       DO UPDATE SET signature_s3_key = EXCLUDED.signature_s3_key, updated_at = NOW()`,
      [target.institution_id, target.account_id, objectKey],
    );
    return { id: target.account_id, signatureS3Key: objectKey };
  }

  async getSignatureUrl(requester: AuthUser, targetId: string) {
    const target = await this.loadTarget(targetId, requester.institutionId!);

    let allowed =
      requester.id === target.account_id || this.isPrincipalLike(requester);
    if (!allowed && target.department_id) {
      const head = await this.db.maybeOne(
        `SELECT 1 AS ok FROM core.departments
          WHERE id = $1::uuid AND hod_account_id = $2::uuid LIMIT 1`,
        [target.department_id, requester.id],
      );
      if (head) allowed = true;
      if (!allowed) {
        const grant = await this.db.maybeOne(
          `SELECT 1 AS ok FROM core.creator_permissions
            WHERE account_id = $1::uuid AND institution_id = $2::uuid
              AND department_id = $3::uuid AND can_view_department_staff = true
              AND is_active = true AND revoked_at IS NULL LIMIT 1`,
          [requester.id, requester.institutionId, target.department_id],
        );
        if (grant) allowed = true;
      }
    }
    if (!allowed) {
      throw new ForbiddenException('You cannot view this signature');
    }
    if (!target.signature_s3_key) {
      throw new NotFoundException('No signature on file for this member');
    }
    const signedUrl = await this.supabase.createSignedDownload(
      this.supabase.signaturesBucket(),
      target.signature_s3_key,
      900,
    );
    return { signedUrl, expiresIn: 900 };
  }
}

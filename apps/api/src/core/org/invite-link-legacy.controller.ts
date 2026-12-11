import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { DatabaseService } from '../../database/database.service';

/**
 * Edumind compat: smart redirect pages for teacher/student invite links.
 * Storage mapping (Selaura): teacher code resolves against
 * `core.departments.code`, falling back to `core.institutions.invite_code`
 * (generated + saved when the resolved institution has none yet); student
 * invite resolves `lms.subjects` by id (class_code is unique per
 * institution). Deep-link formats preserved from Edumind:
 * `selaura://join?role=teacher&code=<code>` and
 * `selaura://join?role=student&classId=<subjectId>`.
 */
@ApiTags('Invite Links')
@Controller('invite')
export class InviteLinkLegacyController {
  constructor(private readonly db: DatabaseService) {}

  @Public()
  @Get('teacher')
  @ApiOperation({
    summary:
      'Smart redirect page for teacher invite links — serves HTML with deep link + app store fallback',
  })
  async teacherInvite(
    @Query('code') code: string,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const userAgent = request.headers['user-agent'] || '';
    let contextName = 'Your Department';
    let institutionName = 'Institution';

    if (code) {
      try {
        const resolved = await this.resolveTeacherCode(code);
        if (resolved) {
          contextName = resolved.departmentName || contextName;
          institutionName = resolved.institutionName || institutionName;
        }
      } catch {
        // Code might be invalid — still show the page with generic text
      }
    }

    const deepLinkUrl = `selaura://join?role=teacher${code ? `&code=${code}` : ''}`;
    const html = this.generateInvitePage({
      role: 'teacher',
      deepLinkUrl,
      title: `Join ${contextName}`,
      subtitle: `You've been invited to join the <strong>${this.escapeHtml(contextName)}</strong> department at <strong>${this.escapeHtml(institutionName)}</strong> as a teacher.`,
      contextName,
      institutionName,
      userAgent,
    });
    response.status(HttpStatus.OK).type('text/html').send(html);
  }

  @Public()
  @Get('student/:subjectId')
  @ApiOperation({
    summary:
      'Smart redirect page for student invite links — serves HTML with deep link + app store fallback',
  })
  async studentInvite(
    @Param('subjectId') subjectId: string,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const userAgent = request.headers['user-agent'] || '';
    let contextName = 'Your Class';
    let institutionName = 'Institution';
    let className = '';

    if (subjectId) {
      try {
        const subject = await this.getPublicSubject(subjectId);
        if (subject) {
          contextName = subject.name || contextName;
          className = subject.class_name || '';
          institutionName = subject.institution_name || institutionName;
        }
      } catch {
        // Subject might be invalid — still show the page with generic text
      }
    }

    const displayName = className ? `${contextName} (${className})` : contextName;
    const deepLinkUrl = `selaura://join?role=student&classId=${subjectId}`;

    const html = this.generateInvitePage({
      role: 'student',
      deepLinkUrl,
      title: `Join ${displayName}`,
      subtitle: `You've been invited to join <strong>${this.escapeHtml(displayName)}</strong> at <strong>${this.escapeHtml(institutionName)}</strong> as a student.`,
      contextName: displayName,
      institutionName,
      userAgent,
    });
    response.status(HttpStatus.OK).type('text/html').send(html);
  }

  private async resolveTeacherCode(code: string): Promise<{
    departmentName: string | null;
    institutionName: string | null;
    institutionId: string;
  } | null> {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return null;

    const byDepartment = await this.db.maybeOne<{
      department_name: string;
      institution_name: string;
      institution_id: string;
      invite_code: string | null;
    }>(
      `select d.name as department_name, i.name as institution_name,
              i.id as institution_id, i.invite_code
         from core.departments d
         join core.institutions i on i.id = d.institution_id
        where upper(d.code) = $1 and d.is_active = true
        limit 1`,
      [normalized],
    );
    if (byDepartment) {
      if (!byDepartment.invite_code) {
        await this.ensureInstitutionInviteCode(byDepartment.institution_id);
      }
      return {
        departmentName: byDepartment.department_name,
        institutionName: byDepartment.institution_name,
        institutionId: byDepartment.institution_id,
      };
    }

    const byInstitution = await this.db.maybeOne<{
      id: string;
      name: string;
    }>(
      `select id, name from core.institutions
        where upper(invite_code) = $1 limit 1`,
      [normalized],
    );
    if (byInstitution) {
      return {
        departmentName: null,
        institutionName: byInstitution.name,
        institutionId: byInstitution.id,
      };
    }
    return null;
  }

  private async ensureInstitutionInviteCode(institutionId: string) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await this.db.query(
          `update core.institutions set invite_code = $1
            where id = $2 and invite_code is null`,
          [this.generateCode(8), institutionId],
        );
        return;
      } catch {
        // Unique-collision on invite_code; retry with a fresh code.
      }
    }
  }

  private generateCode(length = 8): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  private async getPublicSubject(subjectId: string): Promise<{
    name: string;
    class_name: string | null;
    institution_name: string | null;
  } | null> {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        subjectId,
      )
    ) {
      return null;
    }
    return this.db.maybeOne(
      `select s.name, s.class_name, i.name as institution_name
         from lms.subjects s
         join core.institutions i on i.id = s.institution_id
        where s.id = $1`,
      [subjectId],
    );
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private detectPlatform(userAgent: string): 'ios' | 'android' | 'desktop' {
    const ua = userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) return 'ios';
    if (/android/.test(ua)) return 'android';
    return 'desktop';
  }

  private getStoreUrl(platform: 'ios' | 'android' | 'desktop'): string {
    if (platform === 'ios') {
      return 'https://apps.apple.com/app/selaura';
    }
    return 'https://play.google.com/store/apps/details?id=com.anitus.company';
  }

  private getStoreName(platform: 'ios' | 'android' | 'desktop'): string {
    if (platform === 'ios') return 'App Store';
    if (platform === 'android') return 'Google Play Store';
    return 'your app store';
  }

  private getStoreIcon(platform: 'ios' | 'android' | 'desktop'): string {
    if (platform === 'ios') {
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"/><path d="M10 2c1 .5 2 2 2 5"/></svg>`;
    }
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 7 5 5-5 5V7"/><path d="m21 7-5 5 5 5V7"/><path d="M12 2v20"/></svg>`;
  }

  private generateInvitePage(options: {
    role: 'teacher' | 'student';
    deepLinkUrl: string;
    title: string;
    subtitle: string;
    contextName: string;
    institutionName: string;
    userAgent: string;
  }): string {
    const {
      role,
      deepLinkUrl,
      title,
      subtitle,
      contextName,
      institutionName,
      userAgent,
    } = options;

    const platform = this.detectPlatform(userAgent);
    const storeUrl = this.getStoreUrl(platform);
    const storeName = this.getStoreName(platform);
    const isMobile = platform !== 'desktop';

    const brandColor = '#26A69A';
    const roleLabel = role === 'teacher' ? 'Teacher' : 'Student';
    const roleIcon =
      role === 'teacher'
        ? `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${brandColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
        : `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${brandColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${title} — Selaura</title>
  <meta name="description" content="${subtitle}">

  <!-- Open Graph for rich link previews in messaging apps -->
  <meta property="og:title" content="${title} — Selaura">
  <meta property="og:description" content="${subtitle}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Selaura">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${title} — Selaura">
  <meta name="twitter:description" content="${subtitle}">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet">

  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #0f1117;
      color: #e4e4e7;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      -webkit-font-smoothing: antialiased;
    }

    .container {
      width: 100%;
      max-width: 440px;
      text-align: center;
    }

    .card {
      background: #1a1b23;
      border: 1px solid rgba(255,255,255,0.06);
      border-radius: 24px;
      padding: 40px 32px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.03);
    }

    .brand {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-bottom: 32px;
    }

    .brand-logo {
      width: 44px;
      height: 44px;
      background: linear-gradient(135deg, ${brandColor}, #1a9488);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 800;
      font-size: 20px;
    }

    .brand-name {
      font-weight: 800;
      font-size: 1.8rem;
      letter-spacing: -0.03em;
      color: ${brandColor};
    }

    .icon-circle {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      background: rgba(38, 166, 154, 0.12);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      background: rgba(38, 166, 154, 0.12);
      color: ${brandColor};
      border: 1px solid rgba(38,166,154,0.25);
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-bottom: 16px;
    }

    h1 {
      font-size: 1.6rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 8px;
      color: #f4f4f5;
    }

    .subtitle {
      font-size: 1rem;
      color: #a1a1aa;
      line-height: 1.6;
      margin-bottom: 28px;
    }

    .subtitle strong {
      color: ${brandColor};
      font-weight: 600;
    }

    .context-box {
      background: rgba(38,166,154,0.06);
      border: 1px solid rgba(38,166,154,0.15);
      border-radius: 14px;
      padding: 16px;
      margin-bottom: 28px;
    }

    .context-box .label {
      font-size: 0.75rem;
      color: #71717a;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .context-box .value {
      font-size: 1.1rem;
      font-weight: 700;
      color: #f4f4f5;
    }

    .context-box .inst {
      font-size: 0.85rem;
      color: #a1a1aa;
      margin-top: 2px;
    }

    .btn-primary {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      padding: 16px 24px;
      background: linear-gradient(135deg, ${brandColor}, #1a9488);
      color: #fff;
      border: none;
      border-radius: 14px;
      font-size: 1.05rem;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.2s ease;
      box-shadow: 0 4px 16px rgba(38,166,154,0.3);
    }

    .btn-primary:hover {
      transform: translateY(-1px);
      box-shadow: 0 6px 24px rgba(38,166,154,0.4);
    }

    .btn-primary:active {
      transform: translateY(0);
    }

    .btn-store {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      padding: 16px 24px;
      background: #27272a;
      color: #f4f4f5;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 14px;
      font-size: 1rem;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.2s ease;
      margin-top: 12px;
    }

    .btn-store:hover {
      background: #2d2d32;
      border-color: rgba(255,255,255,0.12);
    }

    .divider {
      display: flex;
      align-items: center;
      gap: 14px;
      margin: 20px 0;
    }

    .divider::before, .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: rgba(255,255,255,0.06);
    }

    .divider span {
      font-size: 0.8rem;
      color: #52525b;
      font-weight: 500;
    }

    .status-text {
      font-size: 0.85rem;
      color: #71717a;
      margin-top: 20px;
      line-height: 1.5;
    }

    .status-text a {
      color: ${brandColor};
      text-decoration: none;
      font-weight: 600;
    }

    .footer {
      margin-top: 28px;
      font-size: 0.8rem;
      color: #3f3f46;
    }

    .spinner {
      display: inline-block;
      width: 18px;
      height: 18px;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: #fff;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .fade-in {
      animation: fadeIn 0.5s ease-out;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }

    /* Desktop-specific styles */
    .desktop-note {
      display: ${isMobile ? 'none' : 'block'};
      margin-top: 20px;
    }

    .mobile-only {
      display: ${isMobile ? 'block' : 'none'};
    }

    .store-buttons {
      display: ${isMobile ? 'none' : 'flex'};
      gap: 12px;
      margin-top: 12px;
    }

    .store-buttons a {
      flex: 1;
    }
  </style>
</head>
<body>
  <div class="container fade-in">
    <div class="card">
      <!-- Brand Header -->
      <div class="brand">
        <div class="brand-logo">S</div>
        <span class="brand-name">Selaura</span>
      </div>

      <!-- Role Icon -->
      <div class="icon-circle">
        ${roleIcon}
      </div>

      <!-- Badge -->
      <div class="badge">${roleLabel} Invite</div>

      <!-- Title -->
      <h1>${title}</h1>
      <p class="subtitle">${subtitle}</p>

      <!-- Context Box -->
      <div class="context-box">
        <div class="label">${role === 'teacher' ? 'Department' : 'Class'}</div>
        <div class="value">${this.escapeHtml(contextName)}</div>
        <div class="inst">${this.escapeHtml(institutionName)}</div>
      </div>

      <!-- Mobile: Open App Button -->
      <div class="mobile-only">
        <a href="${deepLinkUrl}" class="btn-primary" id="openAppBtn">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>
          Open in Selaura App
        </a>

        <div id="storeSection" style="display: none;">
          <div class="divider"><span>don't have the app?</span></div>
          <a href="${storeUrl}" class="btn-store" target="_blank" rel="noreferrer">
            ${this.getStoreIcon(platform)}
            Download from ${storeName}
          </a>
        </div>

        <p class="status-text" id="statusText">
          <span class="spinner"></span> Attempting to open Selaura...
        </p>
      </div>

      <!-- Desktop: Show both store links -->
      <div class="desktop-note">
        <p class="subtitle" style="margin-bottom: 16px;">
          Selaura is a mobile app. Please open this link on your phone, or download the app from your device's app store.
        </p>
        <div class="store-buttons">
          <a href="https://play.google.com/store/apps/details?id=com.anitus.company" class="btn-store" target="_blank" rel="noreferrer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2c1 .5 2 2 2 5"/></svg>
            Google Play
          </a>
          <a href="https://apps.apple.com/app/selaura" class="btn-store" target="_blank" rel="noreferrer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2c1 .5 2 2 2 5"/></svg>
            App Store
          </a>
        </div>
      </div>
    </div>

    <div class="footer">
      &copy; 2026, Selaura Inc. All Rights Reserved.
    </div>
  </div>

  <script>
    (function() {
      var isMobile = ${isMobile};
      if (!isMobile) return;

      // Try deep link immediately
      var deepLink = "${deepLinkUrl}";
      var start = Date.now();

      // Attempt to open the app via the custom scheme
      window.location.href = deepLink;

      // After 2.5 seconds, if we're still here, the app didn't open
      setTimeout(function() {
        var elapsed = Date.now() - start;
        // If less than 4 seconds passed, the app probably didn't open
        if (elapsed < 4000) {
          document.getElementById('storeSection').style.display = 'block';
          document.getElementById('statusText').innerHTML =
            'App not detected. Please download Selaura to continue.';
        }
      }, 2500);

      // Also detect page visibility change (app opened successfully)
      document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
          // App opened successfully, hide the store section
          document.getElementById('statusText').innerHTML =
            'Opening Selaura app...';
        }
      });
    })();
  </script>
</body>
</html>`;
  }
}

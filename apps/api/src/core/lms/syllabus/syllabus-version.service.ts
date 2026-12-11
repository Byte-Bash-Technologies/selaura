import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { DatabaseService } from '../../../database/database.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  assertTeacher,
  institutionIdOf,
} from '../../../common/utils/legacy-role';
import { AiService } from '../ai/ai.service';
import { SyllabusStorageService } from './syllabus-storage.service';
import {
  extractSyllabusText,
  type SyllabusUploadFile,
} from '../teacher/utils/syllabus-file.util';

type SyllabusStatus = 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'ARCHIVED';

@Injectable()
export class SyllabusVersionService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ai: AiService,
    private readonly storage: SyllabusStorageService,
  ) {}

  async lookupByCourseId(
    user: AuthUser,
    courseId?: string,
    subjectName?: string,
  ) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);
    const subjectFilter = (subjectName ?? '').trim().toLowerCase();

    const versions = await this.db
      .query<any>(
        `select v.id, v.version_number, v.status, v.published_at, v.updated_at,
                v.subject_name, v.course_id,
                jsonb_build_object('id', s.id, 'name', s.name, 'class_name', s.class_name) as subjects
           from lms.syllabus_versions v
           left join lms.subjects s on s.id = v.subject_id
          where v.institution_id = $1::uuid
            and v.course_id = $2
            and v.status = 'APPROVED'
          order by v.version_number desc`,
        [institutionId, courseId ?? ''],
      )
      .then((r) => r.rows);

    const subjectRecord = (subjects: unknown) => {
      if (Array.isArray(subjects)) return subjects[0] as { name?: string };
      return subjects as { name?: string } | null;
    };

    const filtered = (versions ?? []).filter((v) => {
      const sub = subjectRecord(v.subjects);
      const name = (v.subject_name ?? sub?.name ?? '').trim().toLowerCase();
      if (!subjectFilter) return true;
      return name === subjectFilter || name.includes(subjectFilter);
    });

    if (!filtered.length) return { found: false, matches: [] };

    const enriched = await Promise.all(
      filtered.map(async (v) => {
        const counts = await this.getVersionCounts(v.id);
        return {
          id: v.id,
          subjectName: v.subject_name ?? subjectRecord(v.subjects)?.name,
          courseId: v.course_id,
          versionNumber: v.version_number,
          publishedAt: v.published_at,
          updatedAt: v.updated_at,
          ...counts,
        };
      }),
    );

    return { found: true, matches: enriched };
  }

  private async getVersionCounts(versionId: string) {
    const units = await this.db
      .query<{ id: string }>(
        `select id from lms.syllabus_units where syllabus_version_id = $1::uuid`,
        [versionId],
      )
      .then((r) => r.rows);

    const unitIds = units?.map((u) => u.id) ?? [];
    let totalTopics = 0;
    if (unitIds.length) {
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from lms.syllabus_topics
          where unit_id = any($1::uuid[])`,
        [unitIds],
      );
      totalTopics = row.count ?? 0;
    }

    return { totalUnits: unitIds.length, totalTopics };
  }

  private async nextVersionNumber(subjectId: string): Promise<number> {
    const data = await this.db.maybeOne<{ version_number: number }>(
      `select version_number from lms.syllabus_versions
        where subject_id = $1::uuid
        order by version_number desc
        limit 1`,
      [subjectId],
    );

    return (data?.version_number ?? 0) + 1;
  }

  private async assertVersionAccess(
    user: AuthUser,
    versionId: string,
    editableOnly = false,
  ) {
    const institutionId = institutionIdOf(user);
    const data = await this.db.maybeOne<any>(
      `select * from lms.syllabus_versions
        where id = $1::uuid and teacher_id = $2::uuid
          and institution_id = $3::uuid
        limit 1`,
      [versionId, user.id, institutionId],
    );

    if (!data) {
      throw new NotFoundException('Syllabus version not found');
    }

    if (editableOnly && !['DRAFT', 'UNDER_REVIEW'].includes(data.status)) {
      throw new ForbiddenException('Only draft syllabi can be edited');
    }

    return data;
  }

  private async fetchVersionFull(versionId: string) {
    const version = await this.db.maybeOne<any>(
      `select * from lms.syllabus_versions where id = $1::uuid limit 1`,
      [versionId],
    );

    if (!version) {
      throw new NotFoundException('Syllabus version not found');
    }

    const units = await this.db
      .query<any>(
        `select * from lms.syllabus_units
          where syllabus_version_id = $1::uuid
          order by sort_order asc`,
        [versionId],
      )
      .then((r) => r.rows);

    const unitIds = units?.map((u) => u.id) ?? [];
    let topics: any[] = [];
    if (unitIds.length) {
      topics = await this.db
        .query<any>(
          `select * from lms.syllabus_topics
            where unit_id = any($1::uuid[])
            order by sort_order asc`,
          [unitIds],
        )
        .then((r) => r.rows);
    }

    const unitsWithTopics = (units ?? []).map((unit) => ({
      ...unit,
      topics: topics.filter((t) => t.unit_id === unit.id),
    }));

    const warnings = this.validateDraft(unitsWithTopics);

    return {
      ...version,
      units: unitsWithTopics,
      warnings,
    };
  }

  async getVersionFull(user: AuthUser, versionId: string) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId);
    return this.fetchVersionFull(versionId);
  }

  async listVersionsForSubject(user: AuthUser, subjectId: string) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);

    const data = await this.db
      .query<any>(
        `select id, version_number, status, published_at, created_at, source_file_name
           from lms.syllabus_versions
          where subject_id = $1::uuid and institution_id = $2::uuid
          order by version_number desc`,
        [subjectId, institutionId],
      )
      .then((r) => r.rows);

    return data ?? [];
  }

  async getLatestApprovedSyllabus(user: AuthUser, subjectId: string) {
    const institutionId = user.institutionId ?? institutionIdOf(user);

    const versions = await this.db
      .query<{ id: string }>(
        `select id from lms.syllabus_versions
          where subject_id = $1::uuid and institution_id = $2::uuid
            and status = 'APPROVED'
          order by version_number desc
          limit 1`,
        [subjectId, institutionId],
      )
      .then((r) => r.rows);

    if (!versions?.length) return null;

    const versionId = versions[0].id;

    const version = await this.db.maybeOne<any>(
      `select id, version_number, status, subject_name
         from lms.syllabus_versions where id = $1::uuid limit 1`,
      [versionId],
    );

    const units = await this.db
      .query<any>(
        `select * from lms.syllabus_units
          where syllabus_version_id = $1::uuid
          order by sort_order asc`,
        [versionId],
      )
      .then((r) => r.rows);

    const unitIds = units?.map((u) => u.id) ?? [];
    let topics: any[] = [];
    if (unitIds.length) {
      topics = await this.db
        .query<any>(
          `select * from lms.syllabus_topics
            where unit_id = any($1::uuid[])
            order by sort_order asc`,
          [unitIds],
        )
        .then((r) => r.rows);
    }

    return {
      ...version,
      units: (units ?? []).map((unit) => ({
        ...unit,
        topics: topics.filter((t) => t.unit_id === unit.id),
      })),
    };
  }

  private async insertDraftStructure(
    versionId: string,
    parsed: Awaited<ReturnType<AiService['parseSyllabusDraft']>>,
  ) {
    for (let u = 0; u < parsed.units.length; u++) {
      const unit = parsed.units[u];
      const unitRow = await this.db.one<any>(
        `insert into lms.syllabus_units (syllabus_version_id, name, sort_order)
         values ($1::uuid, $2, $3)
         returning *`,
        [versionId, unit.name, u],
      );

      const topicRows: Array<{
        unit_id: string;
        name: string;
        sort_order: number;
        confidence: number;
        approved: boolean;
        parent_topic_id: string | null;
      }> = [];

      let sortOrder = 0;
      for (const topic of unit.topics) {
        topicRows.push({
          unit_id: unitRow.id,
          name: topic.name,
          sort_order: sortOrder++,
          confidence: Math.round(topic.confidence * 100),
          approved: false,
          parent_topic_id: null,
        });

        for (const sub of topic.subtopics ?? []) {
          topicRows.push({
            unit_id: unitRow.id,
            name: sub,
            sort_order: sortOrder++,
            confidence: Math.round(topic.confidence * 0.9 * 100),
            approved: false,
            parent_topic_id: null,
          });
        }
      }

      if (topicRows.length) {
        const values = topicRows
          .map(
            (_, i) =>
              `($${i * 6 + 1}::uuid, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}, $${i * 6 + 5}, $${i * 6 + 6}::uuid)`,
          )
          .join(', ');
        const params: unknown[] = [];
        for (const t of topicRows) {
          params.push(
            t.unit_id,
            t.name,
            t.sort_order,
            t.confidence,
            t.approved,
            t.parent_topic_id,
          );
        }
        await this.db.query(
          `insert into lms.syllabus_topics
             (unit_id, name, sort_order, confidence, approved, parent_topic_id)
           values ${values}`,
          params,
        );
      }
    }
  }

  async extractToDraft(
    user: AuthUser,
    subjectId: string,
    file: SyllabusUploadFile,
    courseId?: string,
    subjectName?: string,
  ) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);
    const versionNumber = await this.nextVersionNumber(subjectId);
    const versionId = crypto.randomUUID();

    try {
      await this.db.query(
        `insert into lms.syllabus_versions
           (id, institution_id, subject_id, teacher_id, version_number, status,
            course_id, subject_name, source_file_name, source_file_path)
         values ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7, $8, $9, 'pending')`,
        [
          versionId,
          institutionId,
          subjectId,
          user.id,
          versionNumber,
          'DRAFT' as SyllabusStatus,
          courseId ?? null,
          subjectName ?? null,
          file.originalname,
        ],
      );
    } catch (e: any) {
      throw new BadRequestException(e.message);
    }

    const { absolutePath, storedName } = await this.storage.savePermanent(
      versionId,
      file,
    );

    const rawContent = await extractSyllabusText(file, (buf, mime) =>
      this.ai.extractTextFromSyllabusImage(buf, mime),
    );

    const parsed = await this.ai.parseSyllabusDraft(rawContent);
    await this.insertDraftStructure(versionId, parsed);

    const avgConfidence =
      parsed.units
        .flatMap((u) => u.topics)
        .reduce((s, t) => s + t.confidence, 0) /
      Math.max(1, parsed.units.flatMap((u) => u.topics).length);

    await this.db.query(
      `update lms.syllabus_versions
          set source_file_path = $1, source_file_name = $2, raw_content = $3,
              status = 'UNDER_REVIEW', ai_metadata = $4::jsonb, updated_at = now()
        where id = $5::uuid`,
      [
        absolutePath,
        storedName,
        rawContent,
        JSON.stringify({
          model: 'openrouter',
          extractedAt: new Date().toISOString(),
          averageConfidence: avgConfidence,
          unitCount: parsed.units.length,
        }),
        versionId,
      ],
    );

    return this.getVersionFull(user, versionId);
  }

  async cloneToDraft(
    user: AuthUser,
    subjectId: string,
    sourceVersionId: string,
  ) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);

    const source = await this.db.maybeOne<any>(
      `select * from lms.syllabus_versions
        where id = $1::uuid and status = 'APPROVED'
          and institution_id = $2::uuid
        limit 1`,
      [sourceVersionId, institutionId],
    );

    if (!source) {
      throw new NotFoundException('Approved source syllabus not found');
    }

    const versionNumber = await this.nextVersionNumber(subjectId);
    const newVersionId = crypto.randomUUID();

    try {
      await this.db.query(
        `insert into lms.syllabus_versions
           (id, institution_id, subject_id, teacher_id, version_number, status,
            course_id, subject_name, source_file_name, source_file_path,
            raw_content, ai_metadata)
         values ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 'DRAFT', $6, $7, $8, $9, $10, $11::jsonb)`,
        [
          newVersionId,
          institutionId,
          subjectId,
          user.id,
          versionNumber,
          source.course_id,
          source.subject_name,
          source.source_file_name,
          source.source_file_path,
          source.raw_content,
          JSON.stringify({
            ...((source.ai_metadata as object) ?? {}),
            clonedFrom: sourceVersionId,
          }),
        ],
      );
    } catch (e: any) {
      throw new BadRequestException(e.message);
    }

    const units = await this.db
      .query<any>(
        `select * from lms.syllabus_units
          where syllabus_version_id = $1::uuid
          order by sort_order asc`,
        [sourceVersionId],
      )
      .then((r) => r.rows);

    for (const unit of units ?? []) {
      const newUnit = await this.db.one<any>(
        `insert into lms.syllabus_units (syllabus_version_id, name, sort_order)
         values ($1::uuid, $2, $3)
         returning *`,
        [newVersionId, unit.name, unit.sort_order],
      );

      const topics = await this.db
        .query<any>(
          `select * from lms.syllabus_topics
            where unit_id = $1::uuid
            order by sort_order asc`,
          [unit.id],
        )
        .then((r) => r.rows);

      if (newUnit && topics?.length) {
        const values = topics
          .map(
            (_, i) =>
              `($${i * 6 + 1}::uuid, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}, $${i * 6 + 5}, $${i * 6 + 6}::uuid)`,
          )
          .join(', ');
        const params: unknown[] = [];
        for (const t of topics) {
          params.push(
            newUnit.id,
            t.name,
            t.sort_order,
            t.confidence,
            true,
            t.parent_topic_id,
          );
        }
        await this.db.query(
          `insert into lms.syllabus_topics
             (unit_id, name, sort_order, confidence, approved, parent_topic_id)
           values ${values}`,
          params,
        );
      }
    }

    await this.db.query(
      `update lms.syllabus_versions
          set status = 'UNDER_REVIEW', updated_at = now()
        where id = $1::uuid`,
      [newVersionId],
    );

    return this.getVersionFull(user, newVersionId);
  }

  async approveAllTopics(user: AuthUser, versionId: string) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);

    const units = await this.db
      .query<{ id: string }>(
        `select id from lms.syllabus_units where syllabus_version_id = $1::uuid`,
        [versionId],
      )
      .then((r) => r.rows);

    const unitIds = units?.map((u) => u.id) ?? [];
    if (unitIds.length) {
      await this.db.query(
        `update lms.syllabus_topics set approved = true
          where unit_id = any($1::uuid[])`,
        [unitIds],
      );
    }

    return this.getVersionFull(user, versionId);
  }

  async updateUnit(
    user: AuthUser,
    versionId: string,
    unitId: string,
    name: string,
  ) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    await this.db.query(
      `update lms.syllabus_units set name = $1
        where id = $2::uuid and syllabus_version_id = $3::uuid`,
      [name, unitId, versionId],
    );
    return this.getVersionFull(user, versionId);
  }

  async createUnit(user: AuthUser, versionId: string, name: string) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    const { count } = await this.db.one<{ count: number }>(
      `select count(*)::int as count from lms.syllabus_units
        where syllabus_version_id = $1::uuid`,
      [versionId],
    );

    await this.db.query(
      `insert into lms.syllabus_units (syllabus_version_id, name, sort_order)
       values ($1::uuid, $2, $3)`,
      [versionId, name, count ?? 0],
    );
    return this.getVersionFull(user, versionId);
  }

  async deleteVersion(user: AuthUser, versionId: string) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    await this.db.transaction(async (client) => {
      await client.query(
        `delete from lms.syllabus_topics where unit_id in
           (select id from lms.syllabus_units where syllabus_version_id = $1::uuid)`,
        [versionId],
      );
      await client.query(
        `delete from lms.syllabus_units where syllabus_version_id = $1::uuid`,
        [versionId],
      );
      await client.query(`delete from lms.syllabus_versions where id = $1::uuid`, [
        versionId,
      ]);
    });
    return { success: true, id: versionId };
  }

  async deleteUnit(
    user: AuthUser,
    versionId: string,
    unitId: string,
  ) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    await this.db.query(
      `delete from lms.syllabus_units
        where id = $1::uuid and syllabus_version_id = $2::uuid`,
      [unitId, versionId],
    );
    return this.getVersionFull(user, versionId);
  }

  async updateTopic(
    user: AuthUser,
    versionId: string,
    topicId: string,
    updates: { name?: string; approved?: boolean },
  ) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    const sets: string[] = [];
    const params: unknown[] = [];
    if (updates.name !== undefined) {
      params.push(updates.name);
      sets.push(`name = $${params.length}`);
    }
    if (updates.approved !== undefined) {
      params.push(updates.approved);
      sets.push(`approved = $${params.length}`);
    }
    if (sets.length) {
      params.push(topicId);
      await this.db.query(
        `update lms.syllabus_topics set ${sets.join(', ')} where id = $${params.length}::uuid`,
        params,
      );
    }
    return this.getVersionFull(user, versionId);
  }

  async createTopic(
    user: AuthUser,
    versionId: string,
    unitId: string,
    name: string,
    parentTopicId?: string,
  ) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    const { count } = await this.db.one<{ count: number }>(
      `select count(*)::int as count from lms.syllabus_topics
        where unit_id = $1::uuid`,
      [unitId],
    );

    await this.db.query(
      `insert into lms.syllabus_topics
         (unit_id, name, sort_order, confidence, approved, parent_topic_id)
       values ($1::uuid, $2, $3, 100, false, $4::uuid)`,
      [unitId, name, count ?? 0, parentTopicId ?? null],
    );
    return this.getVersionFull(user, versionId);
  }

  async deleteTopic(
    user: AuthUser,
    versionId: string,
    topicId: string,
  ) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    await this.db.query(
      `delete from lms.syllabus_topics where id = $1::uuid`,
      [topicId],
    );
    return this.getVersionFull(user, versionId);
  }

  async reorderUnits(
    user: AuthUser,
    versionId: string,
    orderedIds: string[],
  ) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    await Promise.all(
      orderedIds.map((id, index) =>
        this.db.query(
          `update lms.syllabus_units set sort_order = $1
            where id = $2::uuid and syllabus_version_id = $3::uuid`,
          [index, id, versionId],
        ),
      ),
    );
    return this.getVersionFull(user, versionId);
  }

  async reorderTopics(
    user: AuthUser,
    versionId: string,
    unitId: string,
    orderedIds: string[],
  ) {
    assertTeacher(user);
    await this.assertVersionAccess(user, versionId, true);
    await Promise.all(
      orderedIds.map((id, index) =>
        this.db.query(
          `update lms.syllabus_topics set sort_order = $1
            where id = $2::uuid and unit_id = $3::uuid`,
          [index, id, unitId],
        ),
      ),
    );
    return this.getVersionFull(user, versionId);
  }

  validateDraft(
    units: Array<{ name: string; topics: Array<{ name: string }> }>,
  ) {
    const warnings: string[] = [];
    if (!units.length) {
      warnings.push('At least 1 unit is required before publishing');
    }
    const totalTopics = units.reduce((n, u) => n + u.topics.length, 0);
    if (totalTopics === 0) {
      warnings.push('At least 1 topic is required before publishing');
    }
    for (const unit of units) {
      const names = unit.topics.map((t) => t.name.trim().toLowerCase());
      const dupes = names.filter((n, i) => names.indexOf(n) !== i);
      if (dupes.length) {
        warnings.push(
          `Duplicate topics in "${unit.name}": ${[...new Set(dupes)].join(', ')}`,
        );
      }
      for (const topic of unit.topics) {
        if (!topic.name.trim()) {
          warnings.push(`Empty topic name in unit "${unit.name}"`);
        }
      }
    }
    return warnings;
  }

  async publish(
    user: AuthUser,
    versionId: string,
    acknowledgeWarnings = false,
  ) {
    assertTeacher(user);
    const full = await this.getVersionFull(user, versionId);

    if (!['DRAFT', 'UNDER_REVIEW'].includes(full.status)) {
      throw new BadRequestException('Only drafts can be published');
    }

    if (full.warnings.length && !acknowledgeWarnings) {
      return {
        published: false,
        warnings: full.warnings,
        message:
          'Validation warnings found. Resubmit with acknowledgeWarnings=true to publish anyway.',
      };
    }

    await this.db.query(
      `update lms.syllabus_versions
          set status = 'APPROVED', published_at = now(), updated_at = now()
        where id = $1::uuid`,
      [versionId],
    );

    await this.syncLegacySyllabusTable(full);

    return {
      published: true,
      versionId,
      versionNumber: full.version_number,
      warnings: full.warnings,
    };
  }

  private async syncLegacySyllabusTable(version: any) {
    const units = version.units.map((u: any, ui: number) => ({
      id: `u${ui + 1}`,
      name: u.name,
      topics: u.topics.map((t: any, ti: number) => ({
        id: `u${ui + 1}t${ti + 1}`,
        name: t.name,
        covered: t.approved ?? false,
      })),
    }));

    await this.db.query(
      `insert into lms.syllabuses
         (institution_id, subject_id, teacher_id, raw_content, file_url, ai_parsed, status)
       values ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb, 'parsed')`,
      [
        version.institution_id,
        version.subject_id,
        version.teacher_id,
        version.raw_content,
        version.source_file_path,
        JSON.stringify({ units }),
      ],
    );
  }

  async compareVersions(
    user: AuthUser,
    versionId: string,
    otherVersionId: string,
  ) {
    assertTeacher(user);
    const [current, other] = await Promise.all([
      this.getVersionFull(user, versionId),
      this.getVersionFull(user, otherVersionId),
    ]);

    const currentTopics = this.flattenTopics(current.units);
    const otherTopics = this.flattenTopics(other.units);

    const currentSet = new Set(currentTopics);
    const otherSet = new Set(otherTopics);

    const added = currentTopics.filter((t) => !otherSet.has(t));
    const removed = otherTopics.filter((t) => !currentSet.has(t));

    const modified: Array<{ from: string; to: string }> = [];
    for (const unit of current.units) {
      const prevUnit = other.units.find(
        (u: any) => u.sort_order === unit.sort_order,
      );
      if (!prevUnit) continue;
      const prevNames = prevUnit.topics.map((t: any) => t.name);
      const currNames = unit.topics.map((t: any) => t.name);
      for (let i = 0; i < Math.max(prevNames.length, currNames.length); i++) {
        if (prevNames[i] && currNames[i] && prevNames[i] !== currNames[i]) {
          modified.push({ from: prevNames[i], to: currNames[i] });
        }
      }
    }

    return { added, removed, modified };
  }

  private flattenTopics(units: any[]): string[] {
    return units.flatMap((u) =>
      u.topics.map((t: any) => `${u.name}::${t.name}`),
    );
  }

  async getApprovedForSubject(user: AuthUser, subjectId: string) {
    const institutionId = institutionIdOf(user);
    const data = await this.db.maybeOne<any>(
      `select * from lms.syllabus_versions
        where subject_id = $1::uuid and status = 'APPROVED'
          and institution_id = $2::uuid
        order by version_number desc
        limit 1`,
      [subjectId, institutionId],
    );

    if (!data) return null;
    return this.fetchVersionFull(data.id);
  }
}

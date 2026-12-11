import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  assertAdminLike,
  assertStudent,
  institutionIdOf,
} from '../../../common/utils/legacy-role';
import { FeedbackQuestionDto } from './dto/feedback.dto';

export type FeedbackQuestion = FeedbackQuestionDto & {
  required: boolean;
  scored: boolean;
};

type FeedbackForm = {
  id: string;
  subject_id: string | null;
  subject_name: string;
  teacher_id: string | null;
  teacher_name: string;
  version: number;
  questions: FeedbackQuestion[];
  published_at: string;
};

type FeedbackResponse = {
  form_id: string;
  answers: Record<string, string | number>;
};

const rounded = (value: number) => Math.round(value * 10) / 10;

const choiceScore = (question: FeedbackQuestion, value: unknown) => {
  if (!question.scored || question.type !== 'choice' || !question.options) {
    return null;
  }
  const index = question.options.indexOf(String(value));
  if (index < 0) return null;
  return question.options.length === 1
    ? 100
    : (index / (question.options.length - 1)) * 100;
};

/** Pure aggregate kept exported so scoring changes remain covered by one small test. */
export function summarizeFeedback(
  forms: FeedbackForm[],
  responses: FeedbackResponse[],
  enrollmentCounts: Record<string, number>,
) {
  const responseByForm = new Map<string, FeedbackResponse[]>();
  for (const response of responses) {
    const list = responseByForm.get(response.form_id) ?? [];
    list.push(response);
    responseByForm.set(response.form_id, list);
  }

  const classWork = forms.map((form) => {
    const formResponses = responseByForm.get(form.id) ?? [];
    const sectionWork = new Map<string, { total: number; count: number }>();
    const questionWork = new Map<
      string,
      {
        prompt: string;
        section: string;
        total: number;
        count: number;
        distribution: Record<string, number>;
      }
    >();
    let total = 0;
    let count = 0;

    for (const question of form.questions) {
      questionWork.set(question.id, {
        prompt: question.prompt,
        section: question.section,
        total: 0,
        count: 0,
        distribution: {},
      });
    }

    for (const response of formResponses) {
      for (const question of form.questions) {
        const value = response.answers?.[question.id];
        if (value === undefined || value === null || value === '') continue;
        const questionStats = questionWork.get(question.id)!;
        const label = String(value);
        questionStats.distribution[label] =
          (questionStats.distribution[label] ?? 0) + 1;

        const score = choiceScore(question, value);
        if (score === null) continue;
        total += score;
        count += 1;
        questionStats.total += score;
        questionStats.count += 1;
        const section = sectionWork.get(question.section) ?? {
          total: 0,
          count: 0,
        };
        section.total += score;
        section.count += 1;
        sectionWork.set(question.section, section);
      }
    }

    const enrolled = form.subject_id
      ? (enrollmentCounts[form.subject_id] ?? 0)
      : 0;
    return {
      id: form.id,
      subjectId: form.subject_id,
      subjectName: form.subject_name,
      teacherId: form.teacher_id,
      teacherName: form.teacher_name,
      version: form.version,
      publishedAt: form.published_at,
      enrolled,
      responseCount: formResponses.length,
      responseRate:
        enrolled > 0
          ? rounded(Math.min(100, (formResponses.length / enrolled) * 100))
          : 0,
      averageScore: count > 0 ? rounded(total / count) : null,
      sections: [...sectionWork.entries()].map(([section, values]) => ({
        section,
        score: rounded(values.total / values.count),
      })),
      questions: [...questionWork.entries()].map(([id, values]) => ({
        id,
        prompt: values.prompt,
        section: values.section,
        score: values.count > 0 ? rounded(values.total / values.count) : null,
        responseCount: Object.values(values.distribution).reduce(
          (sum, value) => sum + value,
          0,
        ),
        distribution: values.distribution,
      })),
      _scoreTotal: total,
      _scoreCount: count,
    };
  });

  const staffWork = new Map<
    string,
    {
      teacherId: string | null;
      teacherName: string;
      classCount: number;
      responseCount: number;
      scoreTotal: number;
      scoreCount: number;
    }
  >();
  for (const item of classWork) {
    const key = item.teacherId ?? item.teacherName;
    const current = staffWork.get(key) ?? {
      teacherId: item.teacherId,
      teacherName: item.teacherName,
      classCount: 0,
      responseCount: 0,
      scoreTotal: 0,
      scoreCount: 0,
    };
    current.classCount += 1;
    current.responseCount += item.responseCount;
    current.scoreTotal += item._scoreTotal;
    current.scoreCount += item._scoreCount;
    staffWork.set(key, current);
  }

  const totalResponses = classWork.reduce(
    (sum, item) => sum + item.responseCount,
    0,
  );
  const totalEnrolled = classWork.reduce((sum, item) => sum + item.enrolled, 0);
  const totalScore = classWork.reduce((sum, item) => sum + item._scoreTotal, 0);
  const scoreCount = classWork.reduce((sum, item) => sum + item._scoreCount, 0);

  return {
    summary: {
      publishedClasses: new Set(
        forms.map((form) => form.subject_id ?? form.subject_name),
      ).size,
      responses: totalResponses,
      responseRate:
        totalEnrolled > 0
          ? rounded(Math.min(100, (totalResponses / totalEnrolled) * 100))
          : 0,
      averageScore: scoreCount > 0 ? rounded(totalScore / scoreCount) : null,
    },
    staff: [...staffWork.values()]
      .map((item) => ({
        teacherId: item.teacherId,
        teacherName: item.teacherName,
        classCount: item.classCount,
        responseCount: item.responseCount,
        averageScore:
          item.scoreCount > 0
            ? rounded(item.scoreTotal / item.scoreCount)
            : null,
      }))
      .sort((a, b) => b.responseCount - a.responseCount),
    classes: classWork.map(({ _scoreTotal, _scoreCount, ...item }) => item),
  };
}

// Default template from Edumind migration 057
// (public.faculty_feedback_default_questions()); the RPC does not exist
// in the Selaura target DB, so the questions are inlined here.
const DEFAULT_QUESTIONS = [
  {"id":"presentation_speed","section":"Presentation","prompt":"Speed","type":"choice","options":["Slow","Acceptable","Fast"],"scored":false},
  {"id":"presentation_language","section":"Presentation","prompt":"Language used","type":"choice","options":["English","Tamil","Both"],"scored":false},
  {"id":"presentation_clarity","section":"Presentation","prompt":"Clarity of speech","type":"choice","options":["To improve","Acceptable"],"scored":true},
  {"id":"presentation_problem_solving","section":"Presentation","prompt":"Problem solving step by step","type":"choice","options":["Skips steps","To improve","Step by step"],"scored":true},
  {"id":"presentation_interaction","section":"Presentation","prompt":"Interaction and doubt clearing","type":"choice","options":["Very dissatisfied","Dissatisfied","Neutral","Satisfied","Very satisfied"],"scored":true},
  {"id":"presentation_explanation","section":"Presentation","prompt":"Explanation and understanding","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"presentation_audibility","section":"Presentation","prompt":"Audibility","type":"choice","options":["To improve","Acceptable"],"scored":true},
  {"id":"presentation_ict","section":"Presentation","prompt":"Usage of ICT tools","type":"choice","options":["Not using","At times","Using"],"scored":true},
  {"id":"presentation_approachability","section":"Presentation","prompt":"Approachability","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"presentation_board","section":"Presentation","prompt":"Chalk and board usage","type":"choice","options":["Not at all","At times","Acceptable"],"scored":true},
  {"id":"presentation_materials","section":"Presentation","prompt":"Promptness in issue of periodical study materials","type":"choice","options":["Not issued","Not prompt","Prompt"],"scored":true},
  {"id":"punctuality_class","section":"Punctuality","prompt":"Punctuality to class","type":"choice","options":["Not punctual","Punctual"],"scored":true},
  {"id":"functionality_tests","section":"Functionality","prompt":"Conduct of tests","type":"choice","options":["Not conducted","Conducted"],"scored":true},
  {"id":"functionality_correction","section":"Functionality","prompt":"Mode of correction of test papers","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"functionality_portion","section":"Functionality","prompt":"Promptness in portion completion and number of portions completed","type":"choice","options":["Not prompt","Prompt"],"scored":true},
  {"id":"control_behaviour","section":"Control","prompt":"Behaviour","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"control_class","section":"Control","prompt":"Class control","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"assignments_count","section":"Assignments","prompt":"Number of assignments given as on date","type":"number","required":false,"scored":false},
  {"id":"assignments_time","section":"Assignments","prompt":"Time of submission given","type":"choice","options":["Immediate","Time given"],"scored":false},
  {"id":"assignments_difficulty","section":"Assignments","prompt":"Status of questions","type":"choice","options":["Easy","Moderate","Difficult"],"scored":false},
  {"id":"laboratory_total","section":"Laboratory","prompt":"Total number of experiments","type":"number","required":false,"scored":false},
  {"id":"laboratory_conducted","section":"Laboratory","prompt":"Number of experiments conducted as on date","type":"number","required":false,"scored":false},
  {"id":"laboratory_punctuality","section":"Laboratory","prompt":"Punctuality to lab","type":"choice","options":["Not punctual","Punctual"],"scored":true},
  {"id":"laboratory_demonstration","section":"Laboratory","prompt":"Demonstration by staff","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"laboratory_observation","section":"Laboratory","prompt":"Promptness in correction of observation","type":"choice","options":["Not prompt","Prompt"],"scored":true},
  {"id":"laboratory_record","section":"Laboratory","prompt":"Promptness in correction of record note","type":"choice","options":["Not prompt","Prompt"],"scored":true},
  {"id":"career_classroom_setup","section":"Career Guidance, Training and Placement","prompt":"Did the trainer have the classroom environment and materials ready for students at the start of class?","type":"choice","options":["Below standard","Meets standard","Above standard"],"scored":true},
  {"id":"career_technology","section":"Career Guidance, Training and Placement","prompt":"Did the trainer use technology or tools to manage the classroom and support student learning?","type":"choice","options":["Below standard","Meets standard","Above standard"],"scored":true},
  {"id":"career_management","section":"Career Guidance, Training and Placement","prompt":"Did the trainer establish classroom management guidelines using working agreements or similar methods to support an effective learning environment?","type":"choice","options":["Below standard","Meets standard","Above standard"],"scored":true},
  {"id":"other_matters","section":"Others","prompt":"Any other matters","type":"text","required":false,"scored":false},
  {"id":"transport","section":"Others","prompt":"Transport issue (specify)","type":"text","required":false,"scored":false},
  {"id":"infrastructure_cleanliness","section":"Others","prompt":"Classroom cleanliness","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"infrastructure_lighting","section":"Others","prompt":"Classroom lighting","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"infrastructure_board","section":"Others","prompt":"Board visibility","type":"choice","options":["Very poor","Poor","Fair","Good","Very good","Excellent","Exceptional"],"scored":true},
  {"id":"office_administration","section":"Others","prompt":"Office administration service","type":"choice","options":["Very dissatisfied","Dissatisfied","Neutral","Satisfied","Very satisfied"],"scored":true},
  {"id":"office_administration_details","section":"Others","prompt":"Office administration service details (optional)","type":"text","required":false,"scored":false},
  {"id":"office_accounts","section":"Others","prompt":"Office accounts service","type":"choice","options":["Very dissatisfied","Dissatisfied","Neutral","Satisfied","Very satisfied"],"scored":true},
  {"id":"office_accounts_details","section":"Others","prompt":"Office accounts service details (optional)","type":"text","required":false,"scored":false},
] as unknown as FeedbackQuestion[];

@Injectable()
export class FeedbackService {
  constructor(private readonly db: DatabaseService) {}

  private normalizeQuestions(input: FeedbackQuestionDto[]): FeedbackQuestion[] {
    const ids = new Set<string>();
    return input.map((raw) => {
      const id = raw.id.trim();
      if (ids.has(id)) {
        throw new BadRequestException(`Duplicate question id: ${id}`);
      }
      ids.add(id);

      const section = raw.section.trim();
      const prompt = raw.prompt.trim();
      if (!section || !prompt) {
        throw new BadRequestException(
          'Question section and prompt are required',
        );
      }

      let options: string[] | undefined;
      if (raw.type === 'choice') {
        options = (raw.options ?? []).map((option) => option.trim());
        if (
          options.length < 2 ||
          options.some((option) => !option) ||
          new Set(options).size !== options.length
        ) {
          throw new BadRequestException(
            `Question "${prompt}" needs at least two unique choices`,
          );
        }
      }

      return {
        id,
        section,
        prompt,
        type: raw.type,
        ...(options ? { options } : {}),
        required: raw.required !== false,
        scored: raw.type === 'choice' && raw.scored === true,
      } as FeedbackQuestion;
    });
  }

  private async getTemplate(
    institutionId: string,
  ): Promise<FeedbackQuestion[]> {
    const existing = await this.db.maybeOne<any>(
      `select questions from lms.faculty_feedback_templates
        where institution_id = $1::uuid limit 1`,
      [institutionId],
    );
    if (existing?.questions) {
      return existing.questions as FeedbackQuestion[];
    }

    const questions = DEFAULT_QUESTIONS;
    await this.db.query(
      `insert into lms.faculty_feedback_templates (institution_id, questions)
       values ($1::uuid, $2::jsonb)
       on conflict (institution_id) do nothing`,
      [institutionId, JSON.stringify(questions)],
    );
    return questions;
  }

  private async getClass(institutionId: string, subjectId: string) {
    const data = await this.db.maybeOne<any>(
      `select id, name, class_name, code, primary_teacher_account_id as teacher_id, department_id
         from lms.subjects
        where id = $1::uuid and institution_id = $2::uuid`,
      [subjectId, institutionId],
    );
    if (!data) throw new NotFoundException('Class not found');
    return data;
  }

  async getInstitutionOverview(user: AuthUser) {
    assertAdminLike(user);
    const institutionId = institutionIdOf(user);
    const questions = await this.getTemplate(institutionId);

    const subjects = await this.db
      .query<any>(
        `select id, name, class_name, code, primary_teacher_account_id as teacher_id, department_id
           from lms.subjects
          where institution_id = $1::uuid
          order by name asc`,
        [institutionId],
      )
      .then((r) => r.rows);

    const forms = await this.db
      .query<any>(
        `select id, subject_id, teacher_id, teacher_name, version, published_at
           from lms.faculty_feedback_forms
          where institution_id = $1::uuid and is_active = true`,
        [institutionId],
      )
      .then((r) => r.rows);

    const enrollments = await this.db
      .query<any>(
        `select subject_id from lms.student_enrollments where institution_id = $1::uuid`,
        [institutionId],
      )
      .then((r) => r.rows);

    const assignments = await this.db
      .query<any>(
        `select subject_id, teacher_account_id as teacher_id from lms.teacher_subjects
          where institution_id = $1::uuid
          order by created_at asc`,
        [institutionId],
      )
      .then((r) => r.rows);

    const formIds = forms.map((form) => form.id);
    const fallbackTeachers = new Map<string, string>();
    for (const assignment of assignments ?? []) {
      if (!fallbackTeachers.has(assignment.subject_id)) {
        fallbackTeachers.set(assignment.subject_id, assignment.teacher_id);
      }
    }
    const teacherIds = [
      ...new Set(
        subjects
          .map(
            (subject) => subject.teacher_id || fallbackTeachers.get(subject.id),
          )
          .filter(Boolean),
      ),
    ] as string[];

    let teachers: any[] = [];
    if (teacherIds.length) {
      teachers = await this.db
        .query<any>(
          `select id, full_name from core.accounts where id = any($1::uuid[])`,
          [teacherIds],
        )
        .then((r) => r.rows);
    }
    let responseRows: any[] = [];
    if (formIds.length) {
      responseRows = await this.db
        .query<any>(
          `select form_id from lms.faculty_feedback_responses where form_id = any($1::uuid[])`,
          [formIds],
        )
        .then((r) => r.rows);
    }

    const teachersMap = new Map<string, string>(
      (teachers ?? []).map((teacher): [string, string] => [
        teacher.id,
        teacher.full_name,
      ]),
    );
    const formsBySubject = new Map(
      forms.map((form) => [form.subject_id, form]),
    );
    const enrollmentCounts: Record<string, number> = {};
    for (const enrollment of enrollments ?? []) {
      enrollmentCounts[enrollment.subject_id] =
        (enrollmentCounts[enrollment.subject_id] ?? 0) + 1;
    }
    const responseCounts: Record<string, number> = {};
    for (const response of responseRows ?? []) {
      responseCounts[response.form_id] =
        (responseCounts[response.form_id] ?? 0) + 1;
    }

    return {
      template: questions,
      classes: subjects.map((subject) => {
        const form = formsBySubject.get(subject.id);
        const teacherId =
          subject.teacher_id || fallbackTeachers.get(subject.id) || null;
        return {
          id: subject.id,
          name: subject.class_name || subject.name,
          code: subject.code,
          teacherId,
          teacherName:
            (teacherId && teachersMap.get(teacherId)) ||
            form?.teacher_name ||
            null,
          enrolled: enrollmentCounts[subject.id] ?? 0,
          published: !!form,
          version: form?.version ?? null,
          publishedAt: form?.published_at ?? null,
          responses: form ? (responseCounts[form.id] ?? 0) : 0,
        };
      }),
    };
  }

  async updateTemplate(
    user: AuthUser,
    input: FeedbackQuestionDto[],
  ) {
    assertAdminLike(user);
    const institutionId = institutionIdOf(user);
    const userId = user.id;
    const questions = this.normalizeQuestions(input);
    const data = await this.db.one<any>(
      `insert into lms.faculty_feedback_templates (institution_id, questions, updated_by, updated_at)
       values ($1::uuid, $2::jsonb, $3::uuid, now())
       on conflict (institution_id) do update set
         questions = excluded.questions,
         updated_by = excluded.updated_by,
         updated_at = now()
       returning questions, updated_at`,
      [institutionId, JSON.stringify(questions), userId],
    );
    return data;
  }

  async getClassEditor(user: AuthUser, subjectId: string) {
    assertAdminLike(user);
    const institutionId = institutionIdOf(user);
    const subject = await this.getClass(institutionId, subjectId);
    const form = await this.db.maybeOne<any>(
      `select id, version, questions, published_at from lms.faculty_feedback_forms
        where institution_id = $1::uuid and subject_id = $2::uuid and is_active = true`,
      [institutionId, subjectId],
    );
    return {
      class: {
        id: subject.id,
        name: subject.class_name || subject.name,
        code: subject.code,
      },
      questions: form?.questions ?? (await this.getTemplate(institutionId)),
      source: form ? 'published' : 'template',
      version: form?.version ?? null,
      publishedAt: form?.published_at ?? null,
    };
  }

  // Replicates Edumind RPC publish_faculty_feedback_form (absent in target DB).
  async publishClassForm(
    user: AuthUser,
    subjectId: string,
    input: FeedbackQuestionDto[],
  ) {
    assertAdminLike(user);
    const institutionId = institutionIdOf(user);
    const userId = user.id;
    await this.getClass(institutionId, subjectId);
    const questions = this.normalizeQuestions(input);

    const result = await this.db.transaction(async (client) => {
      const subjectRes = await client.query(
        `select * from lms.subjects
          where id = $1::uuid and institution_id = $2::uuid
          for update`,
        [subjectId, institutionId],
      );
      const subject: any = subjectRes.rows[0];
      if (!subject) throw new BadRequestException('Class not found in this institution');

      let teacherId: string | null = subject.primary_teacher_account_id ?? null;
      if (!teacherId) {
        const tRes = await client.query(
          `select teacher_account_id from lms.teacher_subjects
            where subject_id = $1::uuid order by created_at asc limit 1`,
          [subjectId],
        );
        teacherId = tRes.rows[0]?.teacher_account_id ?? null;
      }

      let teacherName: string | null = null;
      if (teacherId) {
        const aRes = await client.query(
          `select full_name from core.accounts where id = $1::uuid limit 1`,
          [teacherId],
        );
        teacherName = aRes.rows[0]?.full_name ?? null;
      }
      if (!teacherId || !teacherName) {
        throw new BadRequestException(
          'Assign a staff member to this class before publishing feedback',
        );
      }

      const vRes = await client.query(
        `select coalesce(max(version), 0) + 1 as version from lms.faculty_feedback_forms where subject_id = $1::uuid`,
        [subjectId],
      );
      const version = Number(vRes.rows[0]?.version ?? 1);

      await client.query(
        `update lms.faculty_feedback_forms set is_active = false
          where subject_id = $1::uuid and is_active = true`,
        [subjectId],
      );

      const subjectName =
        (subject.class_name && subject.class_name.trim()) || subject.name;

      const ins = await client.query(
        `insert into lms.faculty_feedback_forms
           (institution_id, subject_id, subject_name, teacher_id, teacher_name, version, questions, published_by)
         values ($1::uuid,$2::uuid,$3,$4::uuid,$5,$6,$7::jsonb,$8::uuid)
         returning *`,
        [
          institutionId,
          subjectId,
          subjectName,
          teacherId,
          teacherName,
          version,
          JSON.stringify(questions),
          userId,
        ],
      );
      return ins.rows[0];
    });
    return result;
  }

  private async findStudentForm(
    user: AuthUser,
    subjectId: string,
  ) {
    assertStudent(user);
    const institutionId = institutionIdOf(user);
    const studentId = user.id;
    const enrollment = await this.db.maybeOne<any>(
      `select id from lms.student_enrollments
        where institution_id = $1::uuid and student_account_id = $2::uuid and subject_id = $3::uuid`,
      [institutionId, studentId, subjectId],
    );
    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this class');
    }

    const form = await this.db.maybeOne<any>(
      `select id, subject_id, subject_name, teacher_name, version, questions, published_at
         from lms.faculty_feedback_forms
        where institution_id = $1::uuid and subject_id = $2::uuid and is_active = true`,
      [institutionId, subjectId],
    );
    if (!form) return { form: null, submitted: false };

    const response = await this.db.maybeOne<any>(
      `select id, submitted_at from lms.faculty_feedback_responses
        where form_id = $1::uuid and student_id = $2::uuid`,
      [form.id, studentId],
    );
    return { form, submitted: !!response, submittedAt: response?.submitted_at };
  }

  async getStudentForm(user: AuthUser, subjectId: string) {
    return this.findStudentForm(user, subjectId);
  }

  private validateAnswers(
    questions: FeedbackQuestion[],
    input: Record<string, string | number>,
  ) {
    const knownIds = new Set(questions.map((question) => question.id));
    for (const key of Object.keys(input)) {
      if (!knownIds.has(key)) {
        throw new BadRequestException(`Unknown feedback question: ${key}`);
      }
    }

    const answers: Record<string, string | number> = {};
    for (const question of questions) {
      const value = input[question.id];
      const empty = value === undefined || value === null || value === '';
      if (empty) {
        if (question.required) {
          throw new BadRequestException(`Answer required: ${question.prompt}`);
        }
        continue;
      }

      if (question.type === 'choice') {
        if (typeof value !== 'string' || !question.options?.includes(value)) {
          throw new BadRequestException(`Invalid answer: ${question.prompt}`);
        }
        answers[question.id] = value;
      } else if (question.type === 'number') {
        const number = typeof value === 'number' ? value : Number(value);
        if (!Number.isFinite(number) || number < 0 || number > 10000) {
          throw new BadRequestException(`Invalid number: ${question.prompt}`);
        }
        answers[question.id] = number;
      } else {
        const text = String(value).trim();
        if (text.length > 2000) {
          throw new BadRequestException(
            `Answer is too long: ${question.prompt}`,
          );
        }
        if (text) answers[question.id] = text;
      }
    }
    return answers;
  }

  async submitStudentForm(
    user: AuthUser,
    subjectId: string,
    input: Record<string, string | number>,
  ) {
    assertStudent(user);
    const institutionId = institutionIdOf(user);
    const studentId = user.id;
    const state = await this.findStudentForm(user, subjectId);
    if (!state.form) throw new NotFoundException('No feedback form is open');
    if (state.submitted) {
      throw new ConflictException('Feedback has already been submitted');
    }
    const answers = this.validateAnswers(
      state.form.questions as FeedbackQuestion[],
      input,
    );
    try {
      const data = await this.db.one<any>(
        `insert into lms.faculty_feedback_responses (form_id, institution_id, student_id, answers)
         values ($1::uuid,$2::uuid,$3::uuid,$4::jsonb)
         returning id, submitted_at`,
        [state.form.id, institutionId, studentId, JSON.stringify(answers)],
      );
      return data;
    } catch (err: any) {
      if (err?.code === '23505') {
        throw new ConflictException('Feedback has already been submitted');
      }
      throw new BadRequestException(err?.message ?? 'Failed to submit feedback');
    }
  }

  async getAnalytics(
    user: AuthUser,
    subjectId?: string,
    teacherId?: string,
  ) {
    assertAdminLike(user);
    const institutionId = institutionIdOf(user);
    const params: unknown[] = [institutionId];
    let where = `institution_id = $1::uuid`;
    if (subjectId) { params.push(subjectId); where += ` and subject_id = $${params.length}::uuid`; }
    if (teacherId) { params.push(teacherId); where += ` and teacher_id = $${params.length}::uuid`; }

    const forms = await this.db
      .query<any>(
        `select id, subject_id, subject_name, teacher_id, teacher_name, version, questions, published_at
           from lms.faculty_feedback_forms
          where ${where}
          order by published_at desc`,
        params,
      )
      .then((r) => r.rows);
    if (!forms?.length) return summarizeFeedback([], [], {});

    const formIds = forms.map((form) => form.id);
    const subjectIds = [
      ...new Set(forms.map((form) => form.subject_id).filter(Boolean)),
    ] as string[];
    const responses = await this.db
      .query<any>(
        `select form_id, answers from lms.faculty_feedback_responses where form_id = any($1::uuid[])`,
        [formIds],
      )
      .then((r) => r.rows);
    let enrollmentRows: any[] = [];
    if (subjectIds.length) {
      enrollmentRows = await this.db
        .query<any>(
          `select subject_id from lms.student_enrollments
            where institution_id = $1::uuid and subject_id = any($2::uuid[])`,
          [institutionId, subjectIds],
        )
        .then((r) => r.rows);
    }

    const enrollmentCounts: Record<string, number> = {};
    for (const enrollment of enrollmentRows ?? []) {
      enrollmentCounts[enrollment.subject_id] =
        (enrollmentCounts[enrollment.subject_id] ?? 0) + 1;
    }
    return summarizeFeedback(
      forms as FeedbackForm[],
      (responses ?? []) as FeedbackResponse[],
      enrollmentCounts,
    );
  }

  async getIndividualResponses(user: AuthUser, formId: string) {
    assertAdminLike(user);
    const institutionId = institutionIdOf(user);
    const form = await this.db.maybeOne<any>(
      `select id, subject_name, teacher_name, version, questions from lms.faculty_feedback_forms
        where id = $1::uuid and institution_id = $2::uuid`,
      [formId, institutionId],
    );
    if (!form) throw new NotFoundException('Feedback form not found');

    const responses = await this.db
      .query<any>(
        `select r.id, r.student_id, r.answers, r.submitted_at,
                jsonb_build_object('full_name', u.full_name, 'email', u.email) as users
           from lms.faculty_feedback_responses r
           left join core.accounts u on u.id = r.student_id
          where r.form_id = $1::uuid
          order by r.submitted_at desc`,
        [formId],
      )
      .then((r) => r.rows);

    return { form, responses: responses ?? [] };
  }
}

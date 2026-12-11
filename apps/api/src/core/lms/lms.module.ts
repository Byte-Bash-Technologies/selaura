import { Module } from '@nestjs/common';
import { TeacherModule } from './teacher/teacher.module';
import { StudentModule } from './student/student.module';
import { SyllabusModule } from './syllabus/syllabus.module';
import { AssignmentModule } from './assignment/assignment.module';
import { AssessmentModule } from './assessment/assessment.module';
import { QuizModule } from './quiz/quiz.module';
import { ExamModule } from './exam/exam.module';
import { FeedbackModule } from './feedback/feedback.module';
import { GeneralModule } from './general/general.module';
import { AdminModule } from './admin/admin.module';
import { InstitutionModule } from './institution/institution.module';
import { ExamPrepModule } from './exam-prep/exam-prep.module';

/**
 * LMS feature area ported from edumind-pro backend (teacher, student,
 * syllabus, assignments, assessments, quiz, exams, feedback, general
 * chat/stream/exam-spaces). Services use raw SQL against the `lms` schema;
 * AiModule is pulled in by the feature modules that need it.
 */
@Module({
  imports: [
    TeacherModule,
    StudentModule,
    SyllabusModule,
    AssignmentModule,
    AssessmentModule,
    QuizModule,
    ExamModule,
    FeedbackModule,
    GeneralModule,
    AdminModule,
    InstitutionModule,
    ExamPrepModule,
  ],
})
export class LmsModule {}

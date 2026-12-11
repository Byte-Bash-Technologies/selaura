import { Module } from '@nestjs/common';
import { DsaCourseService } from './services/dsa-course.service';
import { DsaProblemService } from './services/dsa-problem.service';
import { DsaProgressService } from './services/dsa-progress.service';
import { DsaSubmissionService } from './services/dsa-submission.service';
import { CodeExecutionService } from './services/code-execution.service';
import { DsaCourseController } from './controllers/dsa-course.controller';
import { DsaProblemController } from './controllers/dsa-problem.controller';
import { DsaSubmissionController } from './controllers/dsa-submission.controller';
import { DsaAdminController } from './controllers/dsa-admin.controller';
import { DsaInsightsController } from './controllers/dsa-insights.controller';
import { ProgressionModule } from '../progression/progression.module';

@Module({
  imports: [ProgressionModule],
  controllers: [
    DsaCourseController,
    DsaProblemController,
    DsaSubmissionController,
    DsaAdminController,
    DsaInsightsController,
  ],
  providers: [
    DsaCourseService,
    DsaProblemService,
    DsaProgressService,
    DsaSubmissionService,
    CodeExecutionService,
  ],
  exports: [
    DsaCourseService,
    DsaProblemService,
    DsaProgressService,
    DsaSubmissionService,
    CodeExecutionService,
  ],
})
export class DsaModule {}

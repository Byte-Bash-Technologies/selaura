import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { DocsFeedbackDto } from '../dto/docs-feedback.dto';

@Injectable()
export class DocsFeedbackService {
  constructor(private readonly db: DatabaseService) {}

  async getFeedback(_token: string, userId: string, articleTitle: string) {
    if (!articleTitle) return { exists: false };
    try {
      const data = await this.db.maybeOne(
        `select id, is_helpful, comments from lms.article_feedback
          where user_id = $1 and article_title = $2`,
        [userId, articleTitle],
      );
      return { exists: !!data, feedback: data || null };
    } catch (e) {
      throw new InternalServerErrorException((e as Error).message);
    }
  }

  async submitFeedback(_token: string, userId: string, dto: DocsFeedbackDto) {
    try {
      const data = await this.db.one<any>(
        `insert into lms.article_feedback (user_id, article_title, is_helpful, comments)
         values ($1,$2,$3,$4)
         on conflict (user_id, article_title) do update
           set is_helpful = excluded.is_helpful, comments = excluded.comments
         returning *`,
        [userId, dto.articleTitle, dto.isHelpful, dto.comments || null],
      );
      return { success: true, data };
    } catch (e) {
      throw new InternalServerErrorException((e as Error).message);
    }
  }
}

import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** OpenAI models on OpenRouter use the `openai/` prefix, e.g. openai/gpt-4o-mini */
const DEFAULT_OPENROUTER_MODEL = 'openai/gpt-4o-mini';
const DEFAULT_MIN_TOPICS_PER_UNIT = 6;
const DEFAULT_TARGET_TOPICS_PER_UNIT = 10;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly apiUrl = 'https://openrouter.ai/api/v1/chat/completions';

  constructor(private config: ConfigService) {}

  private getApiKey(): string {
    const apiKey = this.config.get<string>('OPENROUTER_API_KEY');
    if (!apiKey) {
      throw new InternalServerErrorException(
        'OPENROUTER_API_KEY is not configured',
      );
    }
    return apiKey;
  }

  private resolveModel(
    purpose: 'syllabus' | 'flashcards' | 'assessment' | 'quiz',
  ): string {
    const defaultModel =
      this.config.get<string>('OPENROUTER_MODEL') ?? DEFAULT_OPENROUTER_MODEL;

    if (purpose === 'syllabus') {
      return (
        this.config.get<string>('OPENROUTER_MODEL_SYLLABUS') ?? defaultModel
      );
    }

    if (purpose === 'assessment' || purpose === 'quiz') {
      return (
        this.config.get<string>('OPENROUTER_MODEL_ASSESSMENT') ?? defaultModel
      );
    }

    return (
      this.config.get<string>('OPENROUTER_MODEL_FLASHCARDS') ?? defaultModel
    );
  }

  private async call(
    purpose: 'syllabus' | 'flashcards' | 'assessment' | 'quiz',
    systemPrompt: string,
    userContent: string,
    options?: { jsonObject?: boolean; maxTokens?: number },
  ): Promise<string> {
    const model = this.resolveModel(purpose);
    const res = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.getApiKey()}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://selaura.app',
        'X-Title': 'Selaura',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
        temperature: 0.3,
        max_tokens: options?.maxTokens ?? 3000,
        ...(options?.jsonObject
          ? { response_format: { type: 'json_object' } }
          : {}),
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      this.logger.error(
        `OpenRouter error (${model}): ${res.status} ${errText}`,
      );
      let detail = 'AI service returned an error';
      try {
        const errJson = JSON.parse(errText) as {
          error?: { message?: string };
        };
        if (errJson.error?.message) {
          detail = errJson.error.message;
        }
      } catch {
        /* use default */
      }
      throw new InternalServerErrorException(detail);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new InternalServerErrorException('AI returned an empty response');
    }
    return content as string;
  }

  private normalizeToFiveUnits(parsed: {
    units?: Array<{
      id?: string;
      name?: string;
      topics?: Array<{ id?: string; name?: string; covered?: boolean }>;
    }>;
  }): {
    units: Array<{
      id: string;
      name: string;
      topics: Array<{ id: string; name: string; covered: boolean }>;
    }>;
  } {
    const source = Array.isArray(parsed.units) ? parsed.units : [];
    const units: Array<{
      id: string;
      name: string;
      topics: Array<{ id: string; name: string; covered: boolean }>;
    }> = [];

    for (let i = 0; i < 5; i++) {
      const unit = source[i];
      const unitNum = i + 1;
      const topics = Array.isArray(unit?.topics) ? unit.topics : [];

      const mappedTopics = topics
        .map((topic, topicIndex) => ({
          id: `u${unitNum}t${topicIndex + 1}`,
          name: topic?.name?.trim() || `Topic ${topicIndex + 1}`,
          covered: false as const,
        }))
        .filter((t) => t.name.length > 0);

      units.push({
        id: `u${unitNum}`,
        name: unit?.name?.trim() || `Unit ${unitNum}`,
        topics:
          mappedTopics.length > 0
            ? mappedTopics
            : [
                {
                  id: `u${unitNum}t1`,
                  name: 'Overview',
                  covered: false,
                },
              ],
      });
    }

    return { units };
  }

  private getTopicsPerUnitTargets() {
    const min = Number(
      this.config.get('SYLLABUS_MIN_TOPICS_PER_UNIT') ??
        DEFAULT_MIN_TOPICS_PER_UNIT,
    );
    const target = Number(
      this.config.get('SYLLABUS_TARGET_TOPICS_PER_UNIT') ??
        DEFAULT_TARGET_TOPICS_PER_UNIT,
    );
    return {
      min: Number.isFinite(min) && min > 0 ? min : DEFAULT_MIN_TOPICS_PER_UNIT,
      target:
        Number.isFinite(target) && target > 0
          ? target
          : DEFAULT_TARGET_TOPICS_PER_UNIT,
    };
  }

  async extractTextFromSyllabusImage(
    buffer: Buffer,
    mimeType: string,
  ): Promise<string> {
    const base64 = buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64}`;
    const model = this.resolveModel('syllabus');

    const res = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.getApiKey()}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://selaura.app',
        'X-Title': 'Selaura',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Transcribe all readable text from this syllabus image or scanned document. Return plain text only, preserving section headings and topic lists.',
              },
              {
                type: 'image_url',
                image_url: { url: dataUrl },
              },
            ],
          },
        ],
        temperature: 0.2,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      this.logger.error(`OpenRouter vision error: ${res.status} ${errText}`);
      throw new InternalServerErrorException(
        'Could not read syllabus from image',
      );
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text || text.length < 50) {
      throw new InternalServerErrorException(
        'Could not extract enough text from the image',
      );
    }
    return text;
  }

  async parseSyllabusDraft(rawText: string): Promise<{
    units: Array<{
      name: string;
      topics: Array<{
        name: string;
        confidence: number;
        subtopics?: string[];
      }>;
    }>;
  }> {
    const { min: minTopics, target: targetTopics } =
      this.getTopicsPerUnitTargets();

    const system = `You are an academic syllabus parser. Extract units and topics from the syllabus.
Return ONLY valid JSON:
{"units":[{"name":"Unit title","topics":[{"name":"Topic title","confidence":0.95,"subtopics":["optional child"]}]}]}
Rules:
- Create as many units as the syllabus naturally has (minimum 1, typically 4-8)
- Each unit should have at least ${minTopics} topics when content allows (target ~${targetTopics})
- confidence is 0.0-1.0 reflecting how clearly the topic appears in the source (use <0.7 when uncertain)
- subtopics is optional for hierarchical items
- Extract ALL chapters, modules, weekly topics, labs, and objectives as separate topics
- Do not merge distinct syllabus items`;

    const trimmed = rawText.trim().slice(0, 120_000);
    if (trimmed.length < 50) {
      throw new InternalServerErrorException(
        'Syllabus text is too short to parse',
      );
    }

    const userPrompt = `Parse this syllabus into units and topics with confidence scores.

--- SYLLABUS START ---
${trimmed}
--- SYLLABUS END ---`;

    const raw = await this.call('syllabus', system, userPrompt, {
      jsonObject: true,
    });

    try {
      const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim()) as {
        units?: Array<{
          name?: string;
          topics?: Array<{
            name?: string;
            confidence?: number;
            subtopics?: string[];
          }>;
        }>;
      };

      const units = (parsed.units ?? [])
        .filter((u) => u?.name?.trim())
        .map((unit) => ({
          name: unit.name!.trim(),
          topics: (unit.topics ?? [])
            .filter((t) => t?.name?.trim())
            .map((topic) => ({
              name: topic.name!.trim(),
              confidence: Math.min(
                1,
                Math.max(0, Number(topic.confidence ?? 0.85)),
              ),
              subtopics: topic.subtopics?.filter(Boolean),
            })),
        }));

      if (units.length === 0 || !units.some((u) => u.topics.length > 0)) {
        throw new Error('empty parse');
      }

      return { units };
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid syllabus structure',
      );
    }
  }

  /** @deprecated Use parseSyllabusDraft for teacher approval workflow */
  async parseSyllabus(rawText: string): Promise<{
    units: Array<{
      id: string;
      name: string;
      topics: Array<{ id: string; name: string; covered: boolean }>;
    }>;
  }> {
    const { min: minTopics, target: targetTopics } =
      this.getTopicsPerUnitTargets();

    const system = `You are an academic syllabus parser. Read the FULL syllabus and extract every distinct chapter, module, section, subtopic, and learning objective.
Return ONLY valid JSON with this shape (no markdown, no commentary):
{"units":[{"id":"u1","name":"Unit 1 title","topics":[{"id":"u1t1","name":"Topic A","covered":false},{"id":"u1t2","name":"Topic B","covered":false},{"id":"u1t3","name":"Topic C","covered":false},{"id":"u1t4","name":"Topic D","covered":false}]}]}
Rules:
- Return exactly 5 units: u1, u2, u3, u4, u5
- Each unit MUST have at least ${minTopics} topics; aim for about ${targetTopics} topics per unit when the source material allows it
- Do NOT stop at 2 topics per unit — that is too coarse. Split broad themes into specific teachable topics
- Include every item listed in the syllabus (numbered sections, weekly plans, modules, experiments, labs, readings) as its own topic where possible
- Distribute topics across units in chronological / curriculum order
- Use topic ids u1t1, u1t2, u2t1, etc. (unique within the whole course)
- covered is always false
- Keep names concise (under 12 words) but specific (not generic labels like "Introduction" unless that is the actual syllabus heading)`;

    const trimmed = rawText.trim().slice(0, 120_000);
    if (trimmed.length < 50) {
      throw new InternalServerErrorException(
        'Syllabus text is too short to parse',
      );
    }

    const userPrompt = `Parse this syllabus into 5 units. Each unit needs at least ${minTopics} topics (target ~${targetTopics}). Extract ALL listed topics from the document — do not summarize multiple syllabus items into one topic.

--- SYLLABUS START ---
${trimmed}
--- SYLLABUS END ---`;

    const raw = await this.call('syllabus', system, userPrompt, {
      jsonObject: true,
    });

    try {
      const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
      return this.normalizeToFiveUnits(
        parsed as Parameters<typeof this.normalizeToFiveUnits>[0],
      );
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid JSON for syllabus parsing',
      );
    }
  }

  async generateFlashcards(
    topicName: string,
    subjectName: string,
    count = 7,
  ): Promise<
    Array<{
      id: string;
      question: string;
      answer: string;
      teacher_edited: boolean;
    }>
  > {
    const systemPrompt = `You are an expert educator. Generate exactly ${count} study flashcards for a topic.
Return ONLY a JSON object with this exact structure:
{
  "flashcards": [
    {
      "question": "What is...",
      "answer": "The answer is..."
    }
  ]
}
Keep answers concise but informative (1-3 sentences max).`;

    const userContent = `Generate ${count} flashcards about "${topicName}" for the subject "${subjectName}".`;

    const raw = await this.call('flashcards', systemPrompt, userContent, {
      jsonObject: true,
      maxTokens: 2500,
    });

    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid JSON for flashcards',
      );
    }

    const valid = (Array.isArray(parsed?.flashcards) ? parsed.flashcards : [])
      .filter(
        (f: any) =>
          typeof f.question === 'string' &&
          f.question.trim().length > 0 &&
          typeof f.answer === 'string' &&
          f.answer.trim().length > 0
      )
      .map((f: any, index: number) => ({
        id: `f-${Date.now()}-${index}`,
        question: f.question.trim(),
        answer: f.answer.trim(),
        teacher_edited: false,
      }));

    if (valid.length === 0) {
      throw new InternalServerErrorException('AI generated no valid flashcards');
    }

    return valid;
  }

  async generateTopicOverview(
    topicName: string,
    subjectName: string,
  ): Promise<{
    overview: string;
    keyConcepts: string[];
    importantPoints: string[];
    quickSummary: string;
  }> {
    const systemPrompt = `You are an expert educator creating study materials.
Return ONLY a JSON object with this exact structure summarizing a topic:
{
  "overview": "A solid 1-2 paragraph introduction to the topic.",
  "keyConcepts": ["Concept 1", "Concept 2", "Concept 3", "Concept 4", "Concept 5"],
  "importantPoints": ["Key point 1", "Key point 2", "Key point 3", "Key point 4", "Key point 5"],
  "quickSummary": "A concise 1-sentence revision summary."
}`;

    const userContent = `Generate a topic overview for "${topicName}" in the context of the subject "${subjectName}".`;

    const raw = await this.call('syllabus', systemPrompt, userContent, {
      jsonObject: true,
      maxTokens: 2000,
    });

    try {
      const parsed = JSON.parse(raw);
      
      const getString = (val: any, fallback: string) => 
        typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
        
      const getArray = (val: any, fallback: string[]) => 
        Array.isArray(val) && val.length > 0 
          ? val.filter((item) => typeof item === 'string' && item.trim().length > 0) 
          : fallback;

      return {
        overview: getString(parsed.overview, `Overview of ${topicName}`),
        keyConcepts: getArray(parsed.keyConcepts, ['Key concept']),
        importantPoints: getArray(parsed.importantPoints, ['Important point']),
        quickSummary: getString(parsed.quickSummary, `Summary of ${topicName}`),
      };
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid JSON for topic overview',
      );
    }
  }

  async answerTopicDoubt(
    question: string,
    topicName: string,
    subjectName: string,
  ): Promise<{ isRelated: boolean; answer: string }> {
    const system = `You are an academic tutor strictly restricted to the topic "${topicName}" from subject "${subjectName}".
Your ONLY job is to help students understand this specific topic before they take an assessment.
Return ONLY valid JSON: {"isRelated":boolean,"answer":"your response"}
Rules:
1. If the student's question is clearly related to "${topicName}": set isRelated=true, give a clear helpful educational explanation.
2. If the question is NOT related to "${topicName}" or seems off-topic: set isRelated=false, answer="Please ask questions related to this assessment topic only."
3. Be encouraging, clear, and educational.
4. Do not answer general knowledge, math homework, or unrelated queries.`;

    const raw = await this.call('assessment', system, question, {
      jsonObject: true,
    });

    try {
      return JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      return {
        isRelated: false,
        answer: 'Please ask questions related to this assessment topic only.',
      };
    }
  }

  async generateAssessmentQuestions(
    topicName: string,
    subjectName: string,
    count = 10,
    difficulty: 'easy' | 'medium' | 'hard' | 'mixed' = 'mixed',
  ): Promise<
    Array<{
      id: string;
      question: string;
      options: string[];
      answer: string;
      explanation: string;
      difficulty: string;
      type: string;
      status: string;
      teacher_edited: boolean;
    }>
  > {
    const systemPrompt = `You are an expert educational assessment creator. Generate exactly ${count} multiple choice questions for an assessment.
Return a JSON object with this exact structure:
{
  "questions": [
    {
      "question": "What is...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option A",
      "explanation": "Explanation here",
      "difficulty": "easy"
    }
  ]
}
The answer must match one of the options exactly. Difficulty should be ${difficulty === 'mixed' ? '"easy", "medium", or "hard" randomly distributed' : `always "${difficulty}"`}.`;

    const userContent = `Generate ${count} MCQ questions about "${topicName}" for the subject "${subjectName}".`;

    const raw = await this.call('assessment', systemPrompt, userContent, {
      jsonObject: true,
      maxTokens: 4000,
    });

    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid JSON for assessment questions',
      );
    }

    const valid = (Array.isArray(parsed?.questions) ? parsed.questions : [])
      .filter(
        (q: any) =>
          typeof q.question === 'string' &&
          q.question.trim().length > 0 &&
          Array.isArray(q.options) &&
          q.options.length > 1 &&
          typeof q.answer === 'string' &&
          q.options.includes(q.answer)
      )
      .map((q: any, index: number) => ({
        id: `q-${Date.now()}-${index}`,
        question: q.question.trim(),
        options: q.options.map((o: string) => o.trim()),
        answer: q.answer.trim(),
        explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
        difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : (difficulty === 'mixed' ? 'medium' : difficulty),
        type: 'mcq',
        status: 'draft',
        teacher_edited: false,
      }));

    if (valid.length === 0) {
      throw new InternalServerErrorException(
        'AI generated no valid assessment questions',
      );
    }

    return valid;
  }

  async generateAssignmentQuestionsAndOutcomes(
    subjectName: string,
    topics: string[],
    assignmentType: string,
    difficulty: string,
    count: number,
  ): Promise<{
    title: string;
    instructions: string;
    learningOutcomes: string[];
    questions: Array<{
      id: string;
      prompt: string;
      type: string;
      marks: number;
      expected_answer: string;
    }>;
  }> {
    const system = `You are an expert academic assignment generator.
Generate a structured student assignment based on the subject and selected topics.
Return ONLY valid JSON with this shape:
{
  "title": "Assignment Title",
  "instructions": "Instructions for students, including expectations and guidelines.",
  "learningOutcomes": ["Expected learning outcome 1", "Expected learning outcome 2"],
  "questions": [
    {
      "id": "q1",
      "prompt": "Write the question prompt here.",
      "type": "essay | short_answer | problem_solving | analysis",
      "marks": 20,
      "expected_answer": "Brief summary of what a correct answer should include for grading reference."
    }
  ]
}
Rules:
- Generate exactly \${count} questions.
- Assignment Type is "\${assignmentType}". Tailor instructions and question types to this.
- Difficulty level is "\${difficulty}".
- Distribute total marks (usually 100) evenly or logically among questions.`;

    const userPrompt = `Subject: \${subjectName}\nSelected Topics:\n\${topics.join('\n')}\nGenerate the assignment structure now.`;

    const raw = await this.call('assessment', system, userPrompt, {
      jsonObject: true,
    });

    try {
      return JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid assignment generation JSON',
      );
    }
  }

  async analyzeSubmissionText(
    assignmentTitle: string,
    instructions: string,
    questions: any[],
    textContent: string,
  ): Promise<{
    isComplete: boolean;
    extractedTextSummary: string;
    missingSections: string[];
    evaluationSuggestions: string;
  }> {
    const system = `You are an academic submission analyzer.
Analyze the student's submission text against the assignment instructions and questions.
Check for completeness, extract text key points, and identify missing sections.
Return ONLY valid JSON with this shape:
{
  "isComplete": boolean,
  "extractedTextSummary": "Brief 2-3 sentence summary of the student's submission.",
  "missingSections": ["List of missing questions or required sections..."],
  "evaluationSuggestions": "Evaluation suggestions for the teacher."
}`;

    const userPrompt = `Assignment Title: \${assignmentTitle}
Instructions: \${instructions}
Questions: \${JSON.stringify(questions)}

Student Submission:
\${textContent}`;

    const raw = await this.call('assessment', system, userPrompt, {
      jsonObject: true,
    });

    try {
      return JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid submission analysis JSON',
      );
    }
  }

  async evaluateSubmission(
    assignmentTitle: string,
    questions: any[],
    textContent: string,
    totalMarks = 100,
  ): Promise<{
    suggestedScore: number;
    strengths: string;
    weaknesses: string;
    missingConcepts: string[];
    improvementSuggestions: string;
  }> {
    const system = `You are an AI-assisted academic evaluator.
Evaluate the student's submission text against the assignment questions and expected answers.
Provide a suggested score (out of \${totalMarks} marks), strengths, weaknesses, missing concepts, and improvement suggestions.
Return ONLY valid JSON with this shape:
{
  "suggestedScore": number,
  "strengths": "Detailed feedback on what the student did well.",
  "weaknesses": "Detailed feedback on what was missing or incorrect.",
  "missingConcepts": ["concept1", "concept2"],
  "improvementSuggestions": "Step-by-step guidance on how the student can improve."
}`;

    const userPrompt = `Assignment Title: \${assignmentTitle}
Questions & expected answers: \${JSON.stringify(questions)}
Total Marks: \${totalMarks}

Student Submission:
\${textContent}`;

    const raw = await this.call('assessment', system, userPrompt, {
      jsonObject: true,
    });

    try {
      return JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid submission evaluation JSON',
      );
    }
  }

  async generateClassInsights(
    submissions: Array<{
      studentName: string;
      score: number;
      topicName: string;
      evaluation: any;
    }>,
  ): Promise<{
    struggledTopics: string[];
    missingConcepts: string[];
    commonMistakes: string[];
    recommendedRevisionTopics: string[];
  }> {
    const system = `You are an educational analytics AI.
Review the list of student assignment submissions, their scores, and evaluation feedback.
Synthesize class-wide performance to identify struggle areas and improvement paths.
Return ONLY valid JSON with this shape:
{
  "struggledTopics": ["Topic A", "Topic B"],
  "missingConcepts": ["Concept X", "Concept Y"],
  "commonMistakes": ["Mistake details..."],
  "recommendedRevisionTopics": ["Revision topic 1", "Revision topic 2"]
}`;

    const userPrompt = `Submissions Data:\n\${JSON.stringify(submissions)}`;

    const raw = await this.call('assessment', system, userPrompt, {
      jsonObject: true,
    });

    try {
      return JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      throw new InternalServerErrorException(
        'AI returned invalid class insights JSON',
      );
    }
  }

  async generateInstitutionInsights(prompt: string): Promise<string> {
    const system = `You are a data analyst AI for an educational institution. Analyze the provided JSON data and metrics, and summarize the key insights in exactly 3 concise, highly professional bullet points. Do not use markdown other than the bullet points.`;
    const raw = await this.call('assessment', system, prompt, {
      jsonObject: false,
    });
    return raw.trim();
  }

  async generateQuizQuestions(
    topic: string,
    subject: string,
    count: number,
    difficulty: string,
  ): Promise<
    Array<{
      question: string;
      options: string[];
      correctOption: number;
      explanation: string;
      points: number;
    }>
  > {
    // The model truncates long responses, so a single call cannot reliably
    // produce large quizzes (e.g. 50 questions) within the token budget. Generate
    // in small batches and accumulate until we have exactly `count` questions.
    const BATCH_SIZE = 10;

    // Normalize a raw AI question into the canonical shape, tolerating the
    // formatting drift models exhibit (string/letter answer index, options as
    // objects or a letter map, fenced JSON, top-level arrays...).
    const toValid = (q: any) => {
      if (typeof q?.question !== 'string' || q.question.trim().length === 0) {
        return null;
      }

      let rawOptions: any[];
      if (Array.isArray(q.options)) {
        rawOptions = q.options;
      } else if (q.options && typeof q.options === 'object') {
        // Some models return an object map like {"A": "...", "B": "..."}.
        rawOptions = Object.values(q.options);
      } else {
        rawOptions = [];
      }
      const optionTexts = rawOptions
        .map((o: any) =>
          typeof o === 'string' ? o : o?.text ?? o?.option_text ?? '',
        )
        .map((s: string) => s.trim());
      if (
        optionTexts.length !== 4 ||
        optionTexts.some((o: string) => o.length === 0)
      ) {
        return null;
      }

      let correctOption: any = q.correctOption;
      if (typeof correctOption === 'string') {
        const trimmed = correctOption.trim();
        if (/^[0-3]$/.test(trimmed)) {
          correctOption = Number(trimmed);
        } else if (/^[A-Da-d]$/.test(trimmed)) {
          correctOption = trimmed.toUpperCase().charCodeAt(0) - 65;
        } else {
          return null;
        }
      }
      if (
        typeof correctOption !== 'number' ||
        !Number.isInteger(correctOption) ||
        correctOption < 0 ||
        correctOption > 3
      ) {
        return null;
      }

      return {
        question: q.question.trim(),
        options: optionTexts,
        correctOption,
        explanation:
          typeof q.explanation === 'string' ? q.explanation.trim() : '',
        points: typeof q.points === 'number' && q.points > 0 ? q.points : 100,
      };
    };

    const systemPromptFor = (batch: number) =>
      `You are an expert educational quiz creator. Generate exactly ${batch} multiple choice questions for a quiz.
Return a JSON object with this exact structure:
{
  "questions": [
    {
      "question": "What is...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctOption": 1,
      "explanation": "Explanation here",
      "points": 100
    }
  ]
}
correctOption is 0-indexed. Always return exactly 4 options. Each question must be unique. Difficulty: ${difficulty}.`;

    const userContentFor = (batch: number, already: any[]) =>
      `Generate ${batch} ${difficulty} difficulty MCQ questions about "${topic}" for the subject "${subject}"${
        already.length > 0
          ? '.\n\nDo NOT repeat any of these already-generated questions:\n' +
            already
              .map((q: any, i: number) => `${i + 1}. ${q.question}`)
              .join('\n')
          : ''
      }`;

    const seen = new Set<string>();
    const valid: any[] = [];
    const maxAttempts = Math.ceil(count / BATCH_SIZE) + 2;
    let attempt = 0;
    // Keep the last provider error so callers see the real cause (e.g. an
    // OpenRouter 402 insufficient-credits / 429 / auth failure) instead of a
    // generic "no valid questions" message.
    let lastError: Error | null = null;

    const collect = (raw: string) => {
      const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
      const batchValid = (
        Array.isArray(parsed?.questions)
          ? parsed.questions
          : Array.isArray(parsed)
            ? parsed
            : []
      )
        .map(toValid)
        .filter((q: any) => q !== null);
      // Drop duplicates that may be generated across batches.
      for (const q of batchValid) {
        if (!seen.has(q.question.toLowerCase())) {
          seen.add(q.question.toLowerCase());
          valid.push(q);
        }
        if (valid.length >= count) break;
      }
    };

    while (valid.length < count && attempt < maxAttempts) {
      attempt += 1;
      let batch = Math.min(BATCH_SIZE, count - valid.length);

      // If the provider rejects the request (e.g. the balance can't cover the
      // max_tokens for a large batch), retry with a smaller batch before
      // giving up rather than aborting the whole generation.
      while (batch >= 1) {
        try {
          const raw = await this.call(
            'quiz',
            systemPromptFor(batch),
            userContentFor(batch, valid),
            {
              jsonObject: true,
              maxTokens: batch * 400,
            },
          );
          collect(raw);
          lastError = null;
          break;
        } catch (e) {
          lastError = e as Error;
          if (batch === 1) break;
          batch = Math.max(1, Math.floor(batch / 2));
        }
      }
    }

    if (valid.length > 0) {
      if (valid.length < count) {
        this.logger.warn(
          `Requested ${count} quiz questions but only generated ${valid.length}`,
        );
      }
      return valid;
    }

    // Surface the underlying provider error so the user knows whether the AI
    // model, the auth/credits, or the parsing is at fault.
    if (lastError?.message) {
      throw new InternalServerErrorException(
        `Quiz generation failed: ${lastError.message}`,
      );
    }

    throw new InternalServerErrorException(
      'AI generated no valid quiz questions',
    );
  }
}

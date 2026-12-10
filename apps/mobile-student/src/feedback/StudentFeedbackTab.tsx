

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CheckCircle, ClipboardText, LockKey } from "phosphor-react-native";
import { useTheme } from "../theme/ThemeContext";
import { useNeuColors, neuSilkyRaised } from "../theme/neuTheme";
import { borderRadius, spacing } from "../theme/tokens";
import { useUIStore } from "../stores/uiStore";
import { feedbackService } from "./feedbackService";
import { FeedbackQuestion } from "./types";

const errorMessage = (error: any) => {
  const message = error?.response?.data?.message;
  return Array.isArray(message)
    ? message[0]
    : message || "Could not save feedback. Try again.";
};

export const StudentFeedbackTab = ({ classId }: { classId: string }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const { showAlert, showConfirm, showToast } = useUIStore();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<any>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | undefined>();
  const [answers, setAnswers] = useState<Record<string, string | number>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await feedbackService.getStudentForm(classId);
      setForm(data.form);
      setSubmitted(data.submitted);
      setSubmittedAt(data.submittedAt);
    } catch (error) {
      showAlert(errorMessage(error), "error");
    } finally {
      setLoading(false);
    }
  }, [classId, showAlert]);

  useEffect(() => {
    load();
  }, [load]);

  const sections = useMemo(() => {
    const grouped = new Map<string, FeedbackQuestion[]>();
    for (const question of form?.questions ?? []) {
      const list = grouped.get(question.section) ?? [];
      list.push(question);
      grouped.set(question.section, list);
    }
    return [...grouped.entries()];
  }, [form]);

  const answeredCount = useMemo(
    () =>
      (form?.questions ?? []).filter((question: FeedbackQuestion) => {
        const value = answers[question.id];
        return value !== undefined && value !== "";
      }).length,
    [answers, form],
  );

  const submit = async () => {
    const missing = (form.questions as FeedbackQuestion[]).find(
      (question) =>
        question.required !== false &&
        (answers[question.id] === undefined || answers[question.id] === ""),
    );
    if (missing) {
      showAlert(`Please answer “${missing.prompt}”.`, "warning");
      return;
    }

    setSubmitting(true);
    try {
      const result = await feedbackService.submitStudentForm(classId, answers);
      setSubmitted(true);
      setSubmittedAt(result.submitted_at);
      showToast("Feedback submitted");
    } catch (error) {
      showAlert(errorMessage(error), "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator color={c.primary} size="large" />
        <Text style={[styles.muted, { color: c.onSurfaceVariant }]}>
          Loading feedback form…
        </Text>
      </View>
    );
  }

  if (!form) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <View
          style={[styles.emptyIcon, { backgroundColor: c.surfaceContainer }]}
        >
          <ClipboardText size={30} color={c.primary} weight="duotone" />
        </View>
        <Text style={[styles.emptyTitle, { color: c.onSurface }]}>
          No feedback form yet
        </Text>
        <Text style={[styles.emptyCopy, { color: c.onSurfaceVariant }]}>
          Your institution has not published a form for this class.
        </Text>
      </View>
    );
  }

  if (submitted) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <CheckCircle size={58} color={c.success} weight="fill" />
        <Text style={[styles.emptyTitle, { color: c.onSurface }]}>
          Feedback received
        </Text>
        <Text style={[styles.emptyCopy, { color: c.onSurfaceVariant }]}>
          Your institution can review your submitted response.
        </Text>
        {submittedAt ? (
          <Text style={[styles.dateText, { color: c.textMuted }]}>
            Submitted {new Date(submittedAt).toLocaleDateString()}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[neuSilkyRaised(isDark, 22), styles.intro]}>
        <View style={styles.introTop}>
          <View
            style={[styles.emptyIcon, { backgroundColor: c.surfaceContainer }]}
          >
            <ClipboardText size={25} color={c.primary} weight="duotone" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: c.onSurface }]}>
              Faculty feedback
            </Text>
            <Text style={[styles.subtitle, { color: c.onSurfaceVariant }]}>
              {form.teacher_name} · {form.subject_name}
            </Text>
          </View>
        </View>
        <View style={[styles.privacy, { backgroundColor: c.surfaceContainer }]}>
          <LockKey size={15} color={c.primary} weight="fill" />
          <Text style={[styles.privacyText, { color: c.onSurfaceVariant }]}>
            Your institution can review this response with your name.
          </Text>
        </View>
        <View style={styles.progressRow}>
          <Text style={[styles.progressText, { color: c.onSurfaceVariant }]}>
            {answeredCount} of {form.questions.length} answered
          </Text>
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: c.surfaceContainer },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: c.primary,
                  width: `${form.questions.length ? (answeredCount / form.questions.length) * 100 : 0}%`,
                },
              ]}
            />
          </View>
        </View>
      </View>

      {sections.map(([section, questions]) => (
        <View key={section} style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: c.onSurface }]}>
            {section}
          </Text>
          {questions.map((question, index) => (
            <View
              key={question.id}
              style={[
                styles.question,
                {
                  backgroundColor: c.surface,
                  borderColor: c.outlineVariant,
                },
              ]}
            >
              <Text style={[styles.questionText, { color: c.onSurface }]}>
                {question.prompt}
                {question.required === false ? (
                  <Text style={{ color: c.textMuted }}> (optional)</Text>
                ) : null}
              </Text>

              {question.type === "choice" ? (
                <View style={styles.choices}>
                  {question.options?.map((option) => {
                    const selected = answers[question.id] === option;
                    return (
                      <TouchableOpacity
                        key={option}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        activeOpacity={0.8}
                        onPress={() =>
                          setAnswers((current) => ({
                            ...current,
                            [question.id]: option,
                          }))
                        }
                        style={[
                          styles.choice,
                          {
                            backgroundColor: selected
                              ? c.primary
                              : c.surfaceContainer,
                            borderColor: selected
                              ? c.primary
                              : c.outlineVariant,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            { color: selected ? c.onPrimary : c.onSurface },
                          ]}
                        >
                          {option}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <TextInput
                  value={String(answers[question.id] ?? "")}
                  onChangeText={(value) =>
                    setAnswers((current) => ({
                      ...current,
                      [question.id]: value,
                    }))
                  }
                  keyboardType={
                    question.type === "number" ? "numeric" : "default"
                  }
                  multiline={question.type === "text"}
                  maxLength={question.type === "text" ? 2000 : 5}
                  placeholder={
                    question.type === "number"
                      ? "Enter number"
                      : "Write your response"
                  }
                  placeholderTextColor={c.textMuted}
                  style={[
                    styles.input,
                    question.type === "text" && styles.textArea,
                    {
                      color: c.onSurface,
                      backgroundColor: c.surfaceContainer,
                      borderColor: c.outlineVariant,
                    },
                  ]}
                />
              )}
            </View>
          ))}
        </View>
      ))}

      <TouchableOpacity
        accessibilityRole="button"
        disabled={submitting}
        activeOpacity={0.85}
        onPress={() =>
          showConfirm(
            "Submit this response? You cannot change it after submission.",
            submit,
            { confirmLabel: "Submit", title: "Submit feedback" },
          )
        }
        style={[
          styles.submit,
          { backgroundColor: c.primary, opacity: submitting ? 0.6 : 1 },
        ]}
      >
        {submitting ? (
          <ActivityIndicator color={c.onPrimary} />
        ) : (
          <Text style={[styles.submitText, { color: c.onPrimary }]}>
            Submit feedback
          </Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    width: "100%",
    maxWidth: 880,
    alignSelf: "center",
    padding: spacing.lg,
    paddingBottom: 130,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing["3xl"],
  },
  muted: { marginTop: spacing.md, fontFamily: "Outfit-Medium" },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 21,
    fontFamily: "Outfit-Bold",
    marginTop: spacing.lg,
  },
  emptyCopy: {
    fontSize: 14,
    fontFamily: "Outfit-Regular",
    lineHeight: 21,
    textAlign: "center",
    marginTop: spacing.sm,
    maxWidth: 420,
  },
  dateText: {
    fontSize: 12,
    fontFamily: "Outfit-Medium",
    marginTop: spacing.lg,
  },
  intro: { padding: spacing.lg, marginBottom: spacing.xl },
  introTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  title: { fontSize: 22, fontFamily: "Outfit-Bold" },
  subtitle: { fontSize: 13, fontFamily: "Outfit-Medium", marginTop: 2 },
  privacy: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.lg,
  },
  privacyText: { flex: 1, fontSize: 12, fontFamily: "Outfit-Medium" },
  progressRow: { marginTop: spacing.lg },
  progressText: {
    fontSize: 12,
    fontFamily: "Outfit-Medium",
    marginBottom: spacing.sm,
  },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  sectionBlock: { marginBottom: spacing.xl },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Outfit-Bold",
    marginBottom: spacing.md,
  },
  question: {
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  questionText: { fontSize: 15, lineHeight: 21, fontFamily: "Outfit-Bold" },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  choice: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  choiceText: { fontSize: 13, fontFamily: "Outfit-Medium" },
  input: {
    height: 46,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
    fontFamily: "Outfit-Medium",
  },
  textArea: { minHeight: 92, paddingTop: spacing.md, textAlignVertical: "top" },
  submit: {
    height: 52,
    borderRadius: borderRadius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { fontSize: 16, fontFamily: "Outfit-Bold" },
});

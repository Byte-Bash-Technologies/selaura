import React from 'react';
import { StyleProp, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import type { NeuColors } from '../../theme/neuTheme';
import type { DsaCourse } from '../services/dsa';
import { courseLabel } from '../utils';
import { styles } from '../styles';

interface CourseTabsProps {
    courses: DsaCourse[];
    activeCourseId: string;
    isDark: boolean;
    c: NeuColors;
    onSelect: (course: DsaCourse) => void;
    style?: StyleProp<ViewStyle>;
}

/** Language switcher shown above the desktop Overview / Problems content. */
export const CourseTabs = ({ courses, activeCourseId, isDark, c, onSelect, style }: CourseTabsProps) => {
    if (courses.length <= 1) return null;

    return (
        <View style={[styles.courseTabs, style]}>
            {courses.map((course) => {
                const selected = course.id === activeCourseId;
                return (
                    <TouchableOpacity
                        key={course.id}
                        accessibilityRole="tab"
                        onPress={() => onSelect(course)}
                        style={[
                            styles.courseTab,
                            { borderColor: selected ? c.primary : c.outlineVariant },
                            selected && { backgroundColor: c.primary },
                        ]}
                    >
                        <Text style={[styles.courseTabText, { color: selected ? '#FFFFFF' : c.secondary }]}>
                            {courseLabel(course)}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
};

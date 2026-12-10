import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SidebarSimple, Sparkle } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { CHARM_TEAL } from '../../aptitude/constants';
import {
    APTITUDE_GROUPS,
    APTITUDE_SECTIONS,
    type AptitudeSectionConfig,
    type AptitudeSectionKey,
} from '../../aptitude/config/sections';

interface Props {
    activeSection: AptitudeSectionKey;
    collapsed: boolean;
    onToggleCollapse: () => void;
    onSelect: (section: AptitudeSectionConfig) => void;
}

/**
 * Desktop-only left navigation for the Aptitude Arena.
 *
 * The rail is deliberately independent from the student app sidebar: the
 * aptitude pages are pushed above the tab navigator, so they need their own
 * compact, feature-scoped navigation.
 */
export const AptitudeWebLeftNav: React.FC<Props> = ({
    activeSection,
    collapsed,
    onToggleCollapse,
    onSelect,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const activeColor = isDark
        ? CHARM_TEAL.primaryLighter
        : CHARM_TEAL.primary;

    return (
        <View
            style={{
                flex: 1,
                backgroundColor: isDark ? c.surface : '#FFFFFF',
                borderRightWidth: 1,
                borderRightColor: isDark
                    ? 'rgba(45, 212, 191, 0.12)'
                    : 'rgba(13, 148, 136, 0.12)',
                paddingHorizontal: 10,
                paddingTop: 18,
                paddingBottom: 16,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: collapsed ? 'center' : 'space-between',
                    marginBottom: 14,
                    minHeight: 34,
                }}
            >
                {!collapsed && (
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            marginHorizontal: 8,
                        }}
                    >
                        <Text
                            style={{
                                color: activeColor,
                                fontFamily: 'Outfit-Bold',
                                fontSize: 11,
                                letterSpacing: 1.2,
                            }}
                        >
                            APTITUDE ARENA
                        </Text>
                    </View>
                )}

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                        collapsed
                            ? 'Expand aptitude navigation'
                            : 'Collapse aptitude navigation'
                    }
                    accessibilityState={{ expanded: !collapsed }}
                    onPress={onToggleCollapse}
                    style={({ pressed }) => ({
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: isDark
                            ? 'rgba(255,255,255,0.08)'
                            : 'rgba(13, 148, 136, 0.15)',
                        backgroundColor: pressed
                            ? isDark
                                ? 'rgba(45, 212, 191, 0.12)'
                                : 'rgba(13, 148, 136, 0.08)'
                            : isDark
                              ? 'rgba(255,255,255,0.03)'
                              : '#F0FDFA',
                    })}
                >
                    <SidebarSimple size={18} color={activeColor} />
                </Pressable>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 8 }}
            >
                {APTITUDE_GROUPS.map((group) => {
                    const items = APTITUDE_SECTIONS.filter(
                        (section) => section.group === group,
                    );
                    if (!items.length) return null;

                    return (
                        <View key={group} style={{ marginBottom: 12 }}>
                            {!collapsed && (
                                <Text
                                    style={{
                                        marginHorizontal: 12,
                                        marginBottom: 5,
                                        fontSize: 9.5,
                                        letterSpacing: 1,
                                        fontFamily: 'Outfit-Bold',
                                        color: c.onSurfaceVariant,
                                        opacity: 0.72,
                                    }}
                                >
                                    {group.toUpperCase()}
                                </Text>
                            )}

                            {items.map((item) => {
                                const Icon = item.icon;
                                const active = activeSection === item.key;
                                return (
                                    <Pressable
                                        key={item.key}
                                        accessibilityRole="button"
                                        accessibilityLabel={item.label}
                                        accessibilityState={{ selected: active }}
                                        onPress={() => onSelect(item)}
                                        style={({ pressed }) => ({
                                            height: 44,
                                            borderRadius: 12,
                                            paddingHorizontal: collapsed ? 0 : 12,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: collapsed
                                                ? 'center'
                                                : 'flex-start',
                                            gap: 10,
                                            marginBottom: 5,
                                            borderWidth: 1,
                                            borderColor: active
                                                ? isDark
                                                    ? 'rgba(45, 212, 191, 0.35)'
                                                    : 'rgba(13, 148, 136, 0.28)'
                                                : 'transparent',
                                            backgroundColor: active
                                                ? isDark
                                                    ? 'rgba(45, 212, 191, 0.15)'
                                                    : '#E6F7F5'
                                                : pressed
                                                  ? isDark
                                                      ? 'rgba(255,255,255,0.04)'
                                                      : '#F0FDFA'
                                                  : 'transparent',
                                        })}
                                    >
                                        <Icon
                                            size={19}
                                            color={
                                                active
                                                    ? activeColor
                                                    : c.onSurfaceVariant
                                            }
                                            weight={active ? 'fill' : 'regular'}
                                        />
                                        {!collapsed && (
                                            <Text
                                                numberOfLines={1}
                                                style={{
                                                    flex: 1,
                                                    color: active
                                                        ? activeColor
                                                        : c.onSurfaceVariant,
                                                    fontFamily: active
                                                        ? 'Outfit-Bold'
                                                        : 'Outfit-Medium',
                                                    fontSize: 13,
                                                    letterSpacing: -0.1,
                                                }}
                                            >
                                                {item.navLabel}
                                            </Text>
                                        )}
                                    </Pressable>
                                );
                            })}
                        </View>
                    );
                })}
            </ScrollView>
        </View>
    );
};

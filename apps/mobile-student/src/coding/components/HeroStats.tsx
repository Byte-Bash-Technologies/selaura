import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { CheckCircle, Code, Desktop, Trophy } from 'phosphor-react-native';
import type { NeuColors } from '../../theme/neuTheme';
import { QubixLogo } from '../../components/ui/QubixLogo';
import type { DsaProgressSummary } from '../services/dsa';
import { styles } from '../styles';

interface HeroStatsProps {
    isDark: boolean;
    c: NeuColors;
    summary: DsaProgressSummary | null;
    overallPct: number;
    onStart: () => void;
}

/** Hero banner + stat cards — always visible above the desktop tab content. */
export const HeroStats = ({ isDark, c, summary, overallPct, onStart }: HeroStatsProps) => (
    <>
        {/* ── Hero Banner ── */}
        <View style={[styles.heroBanner, { backgroundColor: isDark ? '#0D3B36' : '#0F766E' }]}>
            <View style={styles.heroLeft}>
                <View style={styles.heroBrand}>
                    <View style={[styles.heroLogoBox, { backgroundColor: isDark ? '#1B514C' : 'rgba(255,255,255,0.18)' }]}>
                        <QubixLogo size={36} />
                    </View>
                    <View>
                        <Text style={styles.heroBrandName}>Qubix</Text>
                        <Text style={styles.heroBrandMeta}>DATA STRUCTURES & ALGORITHMS</Text>
                    </View>
                </View>
                <Text style={styles.heroTitle}>Build your problem-solving toolkit.</Text>
                <Text style={styles.heroSubtitle}>
                    Sharpen your coding skills with curated problems, contests and hands-on practice.
                </Text>
                <TouchableOpacity style={styles.heroBtn} activeOpacity={0.85} onPress={onStart}>
                    <Text style={styles.heroBtnText}>▶  Start Practicing  →</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.heroRight} pointerEvents="none">
                <View style={[styles.heroLaptopOuter, { backgroundColor: 'rgba(255,255,255,0.10)' }]}>
                    <View style={[styles.heroLaptopScreen, { backgroundColor: isDark ? '#0D2F2B' : '#093D38' }]}>
                        <Text style={styles.heroLaptopCode}>{'</>'}</Text>
                    </View>
                    <View style={[styles.heroLaptopBase, { backgroundColor: 'rgba(255,255,255,0.15)' }]} />
                </View>
            </View>
        </View>

        {/* ── Stat Cards ── */}
        <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                <View style={[styles.statIcon, { backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : '#D1FAE5' }]}>
                    <CheckCircle size={22} color="#10B981" weight="fill" />
                </View>
                <View style={styles.statText}>
                    <Text style={[styles.statValue, { color: c.onSurface }]}>{summary?.problems_solved ?? 0}</Text>
                    <Text style={[styles.statLabel, { color: c.onSurfaceVariant }]}>Problems Solved</Text>
                </View>
            </View>
            <View style={[styles.statCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                <View style={[styles.statIcon, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : '#CCFBF1' }]}>
                    <Desktop size={22} color={c.primary} />
                </View>
                <View style={styles.statText}>
                    <Text style={[styles.statValue, { color: c.onSurface }]}>{overallPct}%</Text>
                    <Text style={[styles.statLabel, { color: c.onSurfaceVariant }]}>Overall Progress</Text>
                    <View style={[styles.statProgressTrack, { backgroundColor: c.outlineVariant }]}>
                        <View style={[styles.statProgressFill, { backgroundColor: c.primary, width: `${overallPct}%` }]} />
                    </View>
                </View>
            </View>
            <View style={[styles.statCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                <View style={[styles.statIcon, { backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : '#FEF3C7' }]}>
                    <Trophy size={22} color="#F59E0B" weight="fill" />
                </View>
                <View style={styles.statText}>
                    <Text style={[styles.statValue, { color: c.onSurface }]}>—</Text>
                    <Text style={[styles.statLabel, { color: c.onSurfaceVariant }]}>Contests Joined</Text>
                </View>
            </View>
            <View style={[styles.statCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
                <View style={[styles.statIcon, { backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : '#FEF3C7' }]}>
                    <Code size={22} color="#F59E0B" />
                </View>
                <View style={styles.statText}>
                    <Text style={[styles.statValue, { color: c.onSurface }]}>{summary?.total_points ?? 0}</Text>
                    <Text style={[styles.statLabel, { color: c.onSurfaceVariant }]}>Points Earned</Text>
                </View>
            </View>
        </View>
    </>
);

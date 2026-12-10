import React from 'react';
import { View, StyleSheet, Platform, StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { HAPPY_ANNOUNCEMENT_SVG } from '../../assets/illustrations/happyAnnouncementSvg';

interface HappyAnnouncementIllustrationProps {
    width?: number | string;
    height?: number | string;
    style?: StyleProp<ViewStyle>;
}

export const HappyAnnouncementIllustration: React.FC<HappyAnnouncementIllustrationProps> = ({
    width = 160,
    height = 130,
    style,
}) => {
    if (Platform.OS === 'web') {
        return (
            <View
                style={[
                    styles.container,
                    { width: width as any, height: height as any },
                    style,
                ]}
                pointerEvents="none"
            >
                {/* On web, render via div with dangerouslySetInnerHTML so CSS keyframe animations (@keyframes floating, @keyframes zoomIn) run with full hardware acceleration */}
                {React.createElement('div', {
                    style: {
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        pointerEvents: 'none',
                        userSelect: 'none',
                    },
                    dangerouslySetInnerHTML: { __html: HAPPY_ANNOUNCEMENT_SVG },
                })}
            </View>
        );
    }

    return (
        <View
            style={[
                styles.container,
                { width: width as any, height: height as any },
                style,
            ]}
            pointerEvents="none"
        >
            <SvgXml
                xml={HAPPY_ANNOUNCEMENT_SVG}
                width="100%"
                height="100%"
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
});
export default HappyAnnouncementIllustration;


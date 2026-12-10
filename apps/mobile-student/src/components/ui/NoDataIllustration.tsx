import React from 'react';
import { View, StyleSheet, Platform, StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { NO_DATA_SVG } from '../../assets/illustrations/noDataSvg';

interface NoDataIllustrationProps {
    width?: number | string;
    height?: number | string;
    style?: StyleProp<ViewStyle>;
}

export const NoDataIllustration: React.FC<NoDataIllustrationProps> = ({
    width = 340,
    height = 227,
    style,
}) => {
    if (Platform.OS === 'web') {
        return (
            <View
                style={[
                    styles.container,
                    {
                        width: width as any,
                        height: height as any,
                        maxWidth: '100%',
                    },
                    style,
                ]}
                pointerEvents="none"
            >
                {/* On web, render via div with dangerouslySetInnerHTML so CSS keyframe animations run with full hardware acceleration */}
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
                    dangerouslySetInnerHTML: { __html: NO_DATA_SVG },
                })}
            </View>
        );
    }

    return (
        <View
            style={[
                styles.container,
                {
                    width: width as any,
                    height: height as any,
                    maxWidth: '100%',
                },
                style,
            ]}
            pointerEvents="none"
        >
            <SvgXml
                xml={NO_DATA_SVG}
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

export default NoDataIllustration;

import React from 'react';
import { View, StyleSheet, Platform, StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { GROUP_CHAT_SVG } from '../../assets/illustrations/groupChatSvg';

interface GroupChatIllustrationProps {
    width?: number | string;
    height?: number | string;
    style?: StyleProp<ViewStyle>;
}

export const GroupChatIllustration: React.FC<GroupChatIllustrationProps> = ({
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
                    dangerouslySetInnerHTML: { __html: GROUP_CHAT_SVG },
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
                xml={GROUP_CHAT_SVG}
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

export default GroupChatIllustration;


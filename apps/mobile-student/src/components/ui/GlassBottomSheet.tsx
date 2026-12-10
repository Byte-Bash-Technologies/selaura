import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Modal, TouchableOpacity, Animated, useWindowDimensions, ModalProps, ViewStyle, Easing, Platform, KeyboardAvoidingView } from 'react-native';
import { useTheme, syncSystemNavigationBar } from '../../theme/ThemeContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';

interface GlassBottomSheetProps extends ModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  contentStyle?: ViewStyle;
  /** Override the desktop dialog width. */
  desktopWidth?: number;
  /** Direction the desktop card enters from. Defaults to bottom. */
  desktopSlideFrom?: 'bottom' | 'left' | 'right';
}

export const GlassBottomSheet: React.FC<GlassBottomSheetProps> = ({ visible, onClose, children, contentStyle, desktopWidth = 560, desktopSlideFrom = 'bottom', ...props }) => {
  const { isDark } = useTheme();
  const { isDesktop } = useResponsiveLayout();
  const { height, width } = useWindowDimensions();
  const slideAnim = useRef(new Animated.Value(height)).current;
  const isLeft = isDesktop && desktopSlideFrom === 'left';
  const isRight = isDesktop && desktopSlideFrom === 'right';
  const isSide = isLeft || isRight;
  const sideOffset = Math.min(desktopWidth, width);
  const hiddenOffset = isLeft ? -sideOffset : isRight ? sideOffset : 28;

  useEffect(() => {
    if (visible) {
      slideAnim.setValue(isDesktop ? (isSide ? hiddenOffset : 28) : height);
      Animated.timing(slideAnim, {
        toValue: 0,
        useNativeDriver: Platform.OS !== 'web',
        duration: 350,
        easing: Easing.out(Easing.poly(4)),
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: isDesktop ? (isSide ? hiddenOffset : 28) : height,
        duration: 250,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, [visible, slideAnim, height, isDesktop, isSide, hiddenOffset]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={() => syncSystemNavigationBar(isDark)}
      {...props}
    >
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: isDesktop ? 'rgba(6,20,19,0.72)' : 'rgba(0,0,0,0.4)' }]} />
      </TouchableOpacity>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        pointerEvents="box-none"
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            isDesktop
              ? { justifyContent: 'center', alignItems: isLeft ? 'flex-start' : isRight ? 'flex-end' : 'center', padding: 32 }
              : { justifyContent: 'flex-end' },
            Platform.OS === 'web' ? { pointerEvents: 'none' as any } : {},
          ]}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              { transform: [isSide ? { translateX: slideAnim } : { translateY: slideAnim }] },
              isDesktop && {
                width: '100%',
                maxWidth: desktopWidth,
                maxHeight: Math.max(0, height - 64),
                borderRadius: 28,
                overflow: 'hidden',
              },
              contentStyle,
              Platform.OS === 'web' ? { pointerEvents: 'auto' as any } : {},
            ]}
          >
            {children}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

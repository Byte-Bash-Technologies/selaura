import React from 'react';
import { Image, ImageStyle } from 'react-native';

interface QubixLogoProps {
  size?: number;
  /** Tint for the mark — same contract as phosphor icons so it works as a tab icon. */
  color?: string;
  /** Unused by image icons; accepted for phosphor-icon compatibility. */
  weight?: string;
  style?: ImageStyle;
}

/** Qubix brand mark (Codes tab icon) — tintable image-based tab icon. */
export const QubixLogo: React.FC<QubixLogoProps> = ({ size = 20, color, style }) => (
  <Image
    source={require('../../../assets/qubix/qubix-logo-transparent.png')}
    style={[{ width: size, height: size, resizeMode: 'contain', tintColor: color }, style]}
  />
);

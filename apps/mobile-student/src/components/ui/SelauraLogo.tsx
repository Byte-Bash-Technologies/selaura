import React from 'react';
import { Image, ImageStyle } from 'react-native';

interface SelauraLogoProps {
  size?: number;
  style?: ImageStyle;
}

export const SelauraLogo: React.FC<SelauraLogoProps> = ({ size = 40, style }) => (
  <Image
    source={require('../../../assets/edumint/Selaura-logo-trans.png')}
    style={[{ width: size, height: size, resizeMode: 'contain' }, style]}
  />
);

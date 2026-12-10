import React from 'react';

// Native builds keep using Expo's native lifecycle and installation.
export const PwaProvider = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const PwaSettingsCard = () => null;
export const PwaInstallButton = (_props?: { tone?: 'light' | 'dark' }) => null;

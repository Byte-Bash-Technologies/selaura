import React, { createContext, useContext, ReactNode, useEffect, useCallback } from 'react';
import { Platform, AppState } from 'react-native';
import { ThemeColors, lightTheme, darkTheme } from './tokens';
import { useThemeStore } from '../stores/themeStore';
import { NEU_DARK, NEU_LIGHT } from './neuTheme';

type NavigationBarApi = {
    setBackgroundColorAsync?: (color: string) => Promise<void>;
    setButtonStyleAsync?: (style: 'light' | 'dark') => Promise<void>;
    setStyle?: (style: 'auto' | 'inverted' | 'light' | 'dark') => void;
};

let NavigationBar: NavigationBarApi | null = null;
if (Platform.OS === 'android') {
    try {
        NavigationBar = require('expo-navigation-bar') as NavigationBarApi;
    } catch {
        NavigationBar = null;
    }
}

export const syncSystemNavigationBar = (isDark: boolean) => {
    if (Platform.OS !== 'android' || !NavigationBar) return;
    try {
        // Android 15+/16 edge-to-edge: the OS draws the bar transparent and ignores
        // setBackgroundColorAsync/setButtonStyleAsync. setStyle maps to the new
        // WindowInsetsController appearance API: 'light' → dark icons on a light bar,
        // 'dark' → light icons on a dark bar.
        NavigationBar.setStyle?.(isDark ? 'dark' : 'light');
    } catch {
        /* ignore */
    }
    NavigationBar.setBackgroundColorAsync?.(isDark ? NEU_DARK.navBg : NEU_LIGHT.navBg).catch(() => {});
    NavigationBar.setButtonStyleAsync?.(isDark ? 'light' : 'dark').catch(() => {});
};

interface ThemeContextType {
    colors: ThemeColors;
    isDark: boolean;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
    colors: lightTheme,
    isDark: false,
    toggleTheme: () => { },
});

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { theme, toggleTheme } = useThemeStore();
    const isDark = theme === 'dark';
    const colors = isDark ? darkTheme : lightTheme;

    useEffect(() => {
        syncSystemNavigationBar(isDark);
    }, [isDark]);

    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') syncSystemNavigationBar(isDark);
        });
        return () => sub.remove();
    }, [isDark]);

    return (
        <ThemeContext.Provider value={{ colors, isDark, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => useContext(ThemeContext);

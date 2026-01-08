import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Colors } from '@/constants/theme';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
    theme: Theme;
    setTheme: (theme: Theme) => void;
    actualTheme: 'light' | 'dark'; // The resolved theme (system or user choice)
    colors: typeof Colors.light;
}

const ThemeContext = createContext<ThemeContextType>({
    theme: 'system',
    setTheme: () => { },
    actualTheme: 'light',
    colors: Colors.light,
});

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
    const systemColorScheme = useSystemColorScheme();
    const [theme, setThemeState] = useState<Theme>('system');

    useEffect(() => {
        loadTheme();
    }, []);

    const loadTheme = async () => {
        try {
            const savedTheme = await SecureStore.getItemAsync('user_theme_preference');
            if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
                setThemeState(savedTheme as Theme);
            }
        } catch (error) {
            console.log('Failed to load theme preference', error);
        }
    };

    const setTheme = async (newTheme: Theme) => {
        setThemeState(newTheme);
        try {
            await SecureStore.setItemAsync('user_theme_preference', newTheme);
        } catch (error) {
            console.log('Failed to save theme preference', error);
        }
    };

    const actualTheme = theme === 'system' ? (systemColorScheme || 'light') : theme;
    const colors = Colors[actualTheme];

    return (
        <ThemeContext.Provider value={{ theme, setTheme, actualTheme, colors }}>
            {children}
        </ThemeContext.Provider>
    );
};

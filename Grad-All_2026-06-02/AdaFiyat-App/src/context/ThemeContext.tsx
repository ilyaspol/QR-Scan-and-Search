import React, { createContext, useContext, useState, ReactNode } from 'react';

// ============================================
// AdaFiyat Brand Colors — Web ile eşleştirildi
// ============================================

type Theme = 'dark' | 'light';

type ColorPalette = typeof darkColors;

interface ThemeContextType {
    theme: Theme;
    toggleTheme: () => void;
    colors: ColorPalette;
}

const darkColors = {
    background: '#0F0A0D',       // --bg-page (dark)
    surface: '#1A0E15',          // --bg-container (dark)
    surfaceAlt: '#231320',       // --bg-subtle (dark)
    text: '#F5EEF1',             // --text-default (dark)
    textSecondary: '#9C8A95',    // --text-subtle (dark)
    primary: '#D82B6A',          // ruby/magenta (less feminine)
    primaryDark: '#A02C5E',      // --brand-purple
    border: '#2E1A26',           // --border-default (dark)
    inputBackground: '#1A0E15',  // --bg-container (dark)
    inputBorder: '#4A2A3A',      // --border-neutral (dark)
    positive: '#3DD68C',         // --positive (dark)
    negative: '#FF5C72',         // --negative (dark)
    card: '#1A0E15',             // card bg
    headerBg: '#0F0A0D',        // header bg
    tabBar: '#0F0A0D',          // tab bar bg
    accent: '#E8548A',           // lighter ruby for accents
};

const lightColors = {
    background: '#FFFFFF',       // --bg-page
    surface: '#FBF8F9',          // --bg-container
    surfaceAlt: '#F5F2F3',       // --bg-subtle
    text: '#1A0B14',             // --text-default
    textSecondary: '#6B4D5C',    // --text-subtle
    primary: '#C21B59',          // deeper ruby for light mode
    primaryDark: '#2B0A1E',      // --brand-black
    border: '#E2E2E7',           // --border-default
    inputBackground: '#FFFFFF',
    inputBorder: '#C4C3CA',      // --border-neutral
    positive: '#1B7A4A',         // --positive
    negative: '#C62840',         // --negative
    card: '#FFFFFF',
    headerBg: '#FFFFFF',
    tabBar: '#FFFFFF',
    accent: '#D82B6A',           // ruby for accents
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [theme, setTheme] = useState<Theme>('dark');

    const toggleTheme = () => {
        setTheme(prev => prev === 'dark' ? 'light' : 'dark');
    };

    const colors = theme === 'dark' ? darkColors : lightColors;

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, colors }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};

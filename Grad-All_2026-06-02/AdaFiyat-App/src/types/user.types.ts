export interface User {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    createdAt: Date;
}

export interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
    register: (email: string, password: string, firstName?: string, lastName?: string) => Promise<void>;
    logout: () => Promise<void>;
    isGuest: boolean;
    enterAsGuest: () => void;
    exitGuest: () => void;        // misafir modundan çık → Auth (hesap açma) akışına dön
}

export interface RegisterFormData {
    email: string;
    password: string;
    confirmPassword: string;
}

export interface LoginFormData {
    email: string;
    password: string;
}

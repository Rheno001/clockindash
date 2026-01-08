// contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { getToken, removeToken, getUserRole } from '@/services/auth';
import { setAuthToken } from '@/services/api';
import { useRouter, useSegments } from 'expo-router';

interface AuthContextType {
    isAuthenticated: boolean;
    isLoading: boolean;
    userRole: string | null;
    login: () => void;
    logout: () => void;
    hasRole: (allowedRoles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType>({
    isAuthenticated: false,
    isLoading: true,
    userRole: null,
    login: () => { },
    logout: () => { },
    hasRole: () => false,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [userRole, setUserRole] = useState<string | null>(null);
    const router = useRouter();
    const segments = useSegments();

    // Check authentication status on mount
    useEffect(() => {
        checkAuth();
    }, []);

    // Protect routes based on authentication and roles
    useEffect(() => {
        if (isLoading) return;

        // Get the last segment to identify the current screen
        const leafSegment = segments[segments.length - 1] as string;

        // Define public pages explicitly
        const isLoginPage = leafSegment === 'Login';
        // 'index' is used for Splash screens (both root and tabs)
        const isSplashScreen = leafSegment === 'index' || !leafSegment;

        const isPublicPage = isLoginPage || isSplashScreen;

        if (!isAuthenticated && !isPublicPage) {
            // Redirect to Login if not authenticated and not on a public page
            router.replace('/(tabs)/Login');
        } else if (isAuthenticated && leafSegment === 'Registration') {
            // Check if user has permission to access Registration page
            const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
            if (!userRole || !allowedRoles.includes(userRole)) {
                // User doesn't have the required role
                router.replace('/(tabs)/Dashboard');
            }
        }
    }, [isAuthenticated, userRole, segments, isLoading]);

    const checkAuth = async () => {
        try {
            const token = await getToken();
            const role = await getUserRole();

            if (token) {
                setAuthToken(token);
            }

            setIsAuthenticated(!!token);
            setUserRole(role);
        } catch (error) {
            console.error('Error checking auth:', error);
            setIsAuthenticated(false);
            setUserRole(null);
        } finally {
            setIsLoading(false);
        }
    };

    const login = () => {
        setIsAuthenticated(true);
        // Re-fetch user role after login
        getUserRole().then(role => setUserRole(role));
    };

    const logout = async () => {
        await removeToken();
        setIsAuthenticated(false);
        setUserRole(null);
        router.replace('/(tabs)/Login');
    };

    const hasRole = (allowedRoles: string[]) => {
        return !!userRole && allowedRoles.includes(userRole);
    };

    return (
        <AuthContext.Provider value={{ isAuthenticated, isLoading, userRole, login, logout, hasRole }}>
            {children}
        </AuthContext.Provider>
    );
}


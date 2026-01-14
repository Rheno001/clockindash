// contexts/AuthContext.tsx
import { setAuthToken } from '@/services/api';
import { getToken, getUserRole, removeToken } from '@/services/auth';
import { useRouter, useSegments } from 'expo-router';
import React, { createContext, useContext, useEffect, useState } from 'react';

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

    const checkAuth = React.useCallback(async () => {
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
    }, []);

    const login = React.useCallback(() => {
        setIsAuthenticated(true);
        // Re-fetch user role after login
        getUserRole().then(role => setUserRole(role));
    }, []);

    const logout = React.useCallback(async () => {
        await removeToken();
        setIsAuthenticated(false);
        setUserRole(null);
        // Navigation is handled by the useEffect AuthGuard
    }, []);

    const hasRole = React.useCallback((allowedRoles: string[]) => {
        return !!userRole && allowedRoles.includes(userRole);
    }, [userRole]);

    // Memoize the context value to prevent unnecessary re-renders
    const contextValue = React.useMemo(() => ({
        isAuthenticated,
        isLoading,
        userRole,
        login,
        logout,
        hasRole
    }), [isAuthenticated, isLoading, userRole, login, logout, hasRole]);

    // Protect routes based on authentication and roles
    useEffect(() => {
        if (isLoading) return;

        // Get the last segment to identify the current screen
        // Use safely with optional chaining in case segments is empty
        const leafSegment = segments?.[segments.length - 1] as string | undefined;

        // Define public pages explicitly
        const isLoginPage = leafSegment === 'Login';
        // 'index' is used for Splash screens (both root and tabs)
        const isSplashScreen = leafSegment === 'index' || !leafSegment;

        // Debug log to trace navigation state during potential freezes
        // console.log(`AuthGuard: segment=${leafSegment}, auth=${isAuthenticated}, public=${isPublicPage}`);

        const isPublicPage = isLoginPage || isSplashScreen;

        if (!isAuthenticated && !isPublicPage) {
            // Redirect to Login if not authenticated and not on a public page
            router.replace('/Login');
        } else if (isAuthenticated && isLoginPage) {
            // Redirect to Dashboard if already authenticated and on Login page
            router.replace('/(tabs)/Dashboard');
        } else if (isAuthenticated && leafSegment === 'Registration') {
            // Check if user has permission to access Registration page
            const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
            if (!userRole || !allowedRoles.includes(userRole)) {
                // User doesn't have the required role
                router.replace('/(tabs)/Dashboard');
            }
        }
    }, [isAuthenticated, userRole, segments.join('/'), isLoading, router]);

    return (
        <AuthContext.Provider value={contextValue}>
            {children}
        </AuthContext.Provider>
    );
}


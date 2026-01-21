import { getToken } from '@/services/auth';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ImageProps, StyleSheet, View } from 'react-native';

interface AuthenticatedImageProps extends Omit<ImageProps, 'source'> {
    uri: string | null | undefined;
}

const AuthenticatedImage: React.FC<AuthenticatedImageProps> = ({ uri, style, ...props }) => {
    const [imageSource, setImageSource] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!uri) {
            setLoading(false);
            setImageSource(null);
            return;
        }

        let isMounted = true;

        const fetchImage = async () => {
            try {
                if (isMounted) {
                    setLoading(true);
                    setError(null);
                }

                const token = await getToken();

                const headers: any = {};
                if (token) {
                    headers['Authorization'] = `Bearer ${token}`;
                }

                // console.log(`[AuthenticatedImage] Fetching via GET: ${uri}`);
                const response = await fetch(uri, { headers });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const blob = await response.blob();

                const reader = new FileReader();
                reader.onloadend = () => {
                    if (isMounted) {
                        setImageSource({ uri: reader.result as string });
                        setLoading(false);
                    }
                };
                reader.onerror = () => {
                    if (isMounted) {
                        setError("Read failed");
                        setLoading(false);
                    }
                };
                reader.readAsDataURL(blob);
            } catch (e: any) {
                console.warn(`[AuthenticatedImage] Fetch failed for ${uri}:`, e.message);
                if (isMounted) {
                    setError(e.message);
                    // Final fallback: try standard Image component logic if the fetch fails
                    setImageSource({ uri });
                    setLoading(false);
                }
            }
        };

        fetchImage();

        return () => {
            isMounted = false;
        };
    }, [uri]);

    if (!uri) return null;

    if (loading) {
        return (
            <View style={[style, styles.centered]}>
                <ActivityIndicator size="small" color="#008751" />
            </View>
        );
    }

    return (
        <Image
            source={imageSource}
            style={style}
            {...props}
        />
    );
};

const styles = StyleSheet.create({
    centered: {
        justifyContent: 'center',
        alignItems: 'center',
    }
});

export default AuthenticatedImage;

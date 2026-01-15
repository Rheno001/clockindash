import { useTheme } from "@/contexts/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";

export type AlertType = "success" | "error" | "warning" | "info" | "confirm";

export interface AlertButton {
    text: string;
    onPress?: () => void;
    style?: "default" | "cancel" | "destructive";
}

export interface CustomAlertProps {
    visible: boolean;
    title: string;
    message: string;
    type?: AlertType;
    buttons?: AlertButton[];
    onClose: () => void;
    onConfirm?: () => void;
}

const CustomAlert: React.FC<CustomAlertProps> = ({
    visible,
    title,
    message,
    type = "info",
    buttons,
    onClose,
    onConfirm,
}) => {
    const { actualTheme, colors } = useTheme();
    const isDark = actualTheme === "dark";

    // Logic for buttons
    const finalButtons: AlertButton[] = buttons || [
        {
            text: type === "confirm" ? "Confirm" : "OK",
            style: "default",
            onPress: onConfirm
        }
    ];

    // If type is confirm and only one button is provided (default), add a cancel button
    if (type === "confirm" && finalButtons.length === 1) {
        finalButtons.unshift({
            text: "Cancel",
            style: "cancel",
            onPress: onClose
        });
    }

    const getIconConfig = () => {
        switch (type) {
            case "success":
                return {
                    name: "checkmark-circle" as const,
                    color: "#10b981",
                    bgColor: isDark ? "#064e3b" : "#d1fae5",
                };
            case "error":
                return {
                    name: "close-circle" as const,
                    color: "#ef4444",
                    bgColor: isDark ? "#7f1d1d" : "#fee2e2",
                };
            case "warning":
                return {
                    name: "warning" as const,
                    color: "#f59e0b",
                    bgColor: isDark ? "#78350f" : "#fef3c7",
                };
            case "confirm":
                return {
                    name: "help-circle" as const,
                    color: "#3b82f6",
                    bgColor: isDark ? "#1e3a5f" : "#dbeafe",
                };
            case "info":
            default:
                return {
                    name: "information-circle" as const,
                    color: "#3b82f6",
                    bgColor: isDark ? "#1e3a5f" : "#dbeafe",
                };
        }
    };

    const iconConfig = getIconConfig();

    const getButtonStyle = (style?: "default" | "cancel" | "destructive") => {
        switch (style) {
            case "destructive":
                return {
                    backgroundColor: "#ef4444",
                    textColor: "#ffffff",
                };
            case "cancel":
                return {
                    backgroundColor: isDark ? "#374151" : "#f3f4f6",
                    textColor: colors.textSecondary,
                };
            case "default":
            default:
                return {
                    backgroundColor: colors.primary,
                    textColor: "#ffffff",
                };
        }
    };

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
            statusBarTranslucent
        >
            <View style={styles.overlay}>
                <View
                    style={[
                        styles.container,
                        {
                            backgroundColor: colors.card,
                            shadowColor: isDark ? "#000" : "#000",
                        },
                    ]}
                >
                    {/* Icon Header */}
                    <View
                        style={[
                            styles.iconContainer,
                            { backgroundColor: iconConfig.bgColor },
                        ]}
                    >
                        <Ionicons
                            name={iconConfig.name}
                            size={48}
                            color={iconConfig.color}
                        />
                    </View>

                    {/* Title */}
                    <Text style={[styles.title, { color: colors.text }]}>
                        {title.replace(/^[✅❌⚠️ℹ️🔔]+\s*/, "")}
                    </Text>

                    {/* Message */}
                    <Text style={[styles.message, { color: colors.textSecondary }]}>
                        {message}
                    </Text>

                    {/* Buttons */}
                    <View
                        style={[
                            styles.buttonContainer,
                            finalButtons.length > 2 && styles.buttonContainerVertical,
                        ]}
                    >
                        {finalButtons.map((button, index) => {
                            const btnStyle = getButtonStyle(button.style);
                            const isCancel = button.style === "cancel";
                            return (
                                <TouchableOpacity
                                    key={index}
                                    style={[
                                        styles.button,
                                        finalButtons.length <= 2 && styles.buttonHorizontal,
                                        {
                                            backgroundColor: btnStyle.backgroundColor,
                                            borderWidth: isCancel ? 1 : 0,
                                            borderColor: isDark ? "#4b5563" : "#d1d5db",
                                        },
                                    ]}
                                    onPress={() => {
                                        button.onPress?.();
                                        onClose();
                                    }}
                                    activeOpacity={0.8}
                                >
                                    <Text
                                        style={[
                                            styles.buttonText,
                                            { color: btnStyle.textColor },
                                            button.style === "destructive" && styles.buttonTextBold,
                                        ]}
                                    >
                                        {button.text}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
    },
    container: {
        width: "100%",
        maxWidth: 340,
        borderRadius: 20,
        padding: 24,
        alignItems: "center",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 24,
        elevation: 12,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 20,
    },
    title: {
        fontSize: 20,
        fontWeight: "700",
        textAlign: "center",
        marginBottom: 12,
        letterSpacing: 0.3,
    },
    message: {
        fontSize: 15,
        lineHeight: 22,
        textAlign: "center",
        marginBottom: 24,
    },
    buttonContainer: {
        width: "100%",
        flexDirection: "row",
        gap: 12,
    },
    buttonContainerVertical: {
        flexDirection: "column",
    },
    button: {
        paddingVertical: 14,
        paddingHorizontal: 20,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    buttonHorizontal: {
        flex: 1,
    },
    buttonText: {
        fontSize: 15,
        fontWeight: "600",
    },
    buttonTextBold: {
        fontWeight: "700",
    },
});

export default CustomAlert;

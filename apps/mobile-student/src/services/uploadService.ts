import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useChatStore } from '../stores/chatStore';
import { useAuthStore } from '../stores/authStore';
import { chatService } from './dataService';
import { UploadProgress, ExtendedChatMessage } from '../types';
import api from './api';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const ALLOWED_TYPES = [
    'image/*',
    'application/pdf',
    'text/plain',
    'application/zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
];

function generateId(): string {
    return `upload_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export const uploadService = {
    async pickFile(
        options?: { multiple?: boolean },
    ): Promise<{ uri: string; name: string; type: string; size: number }[]> {
        const result = await DocumentPicker.getDocumentAsync({
            type: ALLOWED_TYPES,
            copyToCacheDirectory: true,
            multiple: options?.multiple ?? false,
        });

        if (result.canceled || !result.assets?.length) return [];

        return result.assets.map(asset => ({
            uri: asset.uri,
            name: asset.name,
            type: asset.mimeType || 'application/octet-stream',
            size: asset.size || 0,
        }));
    },

    async pickImage(
        options?: { multiple?: boolean; quality?: number },
    ): Promise<{ uri: string; name: string; type: string; size: number }[]> {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.All,
            allowsMultipleSelection: options?.multiple ?? false,
            quality: options?.quality ?? 0.8,
        });

        if (result.canceled || !result.assets?.length) return [];

        return result.assets.map(asset => {
            const ext = asset.uri.split('.').pop() || 'jpg';
            return {
                uri: asset.uri,
                name: asset.fileName || `image_${Date.now()}.${ext}`,
                type: asset.mimeType || `image/${ext}`,
                size: asset.fileSize || 0,
            };
        });
    },

    async takePhoto(
        options?: { quality?: number },
    ): Promise<{ uri: string; name: string; type: string; size: number } | null> {
        // Request camera permission
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            throw new Error('Camera permission denied');
        }

        const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 1, // full HD quality
            allowsEditing: false,
            exif: false,
        });

        if (result.canceled || !result.assets?.length) return null;

        const asset = result.assets[0];
        const ext = asset.uri.split('.').pop() || 'jpg';
        return {
            uri: asset.uri,
            name: asset.fileName || `photo_${Date.now()}.${ext}`,
            type: asset.mimeType || `image/${ext}`,
            size: asset.fileSize || 0,
        };
    },

    async uploadFile(
        classId: string,
        file: { uri: string; name: string; type: string; size: number },
        caption?: string,
        onProgress?: (id: string, pct: number) => void,
    ): Promise<void> {
        if (file.size > MAX_FILE_SIZE) {
            throw new Error(`File "${file.name}" exceeds the 50MB limit`);
        }

        const id = generateId();
        const abortController = new AbortController();

        const upload: UploadProgress = {
            id,
            fileName: file.name,
            fileSize: file.size,
            progress: 0,
            status: 'pending',
            abortController,
            fileInfo: { uri: file.uri, name: file.name, type: file.type, size: file.size },
        };

        useChatStore.getState().addUpload(upload);

        // Optimistically insert message
        const optimisticMessage: ExtendedChatMessage = {
            id: `opt_${id}`,
            class_id: classId,
            sender_id: useAuthStore.getState().user?.id || 'local',
            content: caption || '',
            message_type: file.type.startsWith('image/') ? 'IMAGE' : 'FILE',
            is_pinned: false,
            file_name: file.name,
            file_url: file.uri, // Use local URI for preview
            file_type: file.type,
            file_size: file.size,
            created_at: new Date().toISOString(),
            status: 'sending',
            uploadId: id,
        };
        useChatStore.getState().addMessage(classId, optimisticMessage);

        try {
            useChatStore.getState().updateUpload(id, { status: 'uploading' });

            const formData = new FormData();
            
            if (caption) {
                formData.append('content', caption);
            }

            if (Platform.OS === 'web') {
                // On Web, passing an object { uri, name } stringifies to "[object Object]".
                // We must fetch the blob from the local blob: URI.
                const res = await fetch(file.uri);
                const blob = await res.blob();
                formData.append('file', blob, file.name);
            } else {
                formData.append('file', {
                    uri: Platform.OS === 'ios' ? file.uri.replace('file://', '') : file.uri,
                    name: file.name,
                    type: file.type,
                } as any);
            }

            const sentMessage = await chatService.sendFile(classId, formData, { signal: abortController.signal });

            // Replace optimistic message
            useChatStore.getState().replaceMessage(classId, optimisticMessage.id, sentMessage as any);

            useChatStore.getState().updateUpload(id, { progress: 100, status: 'done' });
            onProgress?.(id, 100);

            setTimeout(() => {
                useChatStore.getState().removeUpload(id);
            }, 3000);
        } catch (err: any) {
            if (abortController.signal.aborted) {
                useChatStore.getState().updateUpload(id, { status: 'cancelled' });
                useChatStore.getState().removeMessage(classId, optimisticMessage.id);
                return;
            }
            useChatStore.getState().updateUpload(id, {
                status: 'failed',
                error: err?.message || 'Upload failed',
            });
            useChatStore.getState().updateMessage(classId, optimisticMessage.id, { status: 'failed' });
        }
    },

    async retryUpload(classId: string, uploadId: string, messageId?: string): Promise<void> {
        const upload = useChatStore.getState().uploads.find(u => u.id === uploadId);
        if (!upload?.fileInfo) return;
        useChatStore.getState().removeUpload(uploadId);
        if (messageId) {
            useChatStore.getState().removeMessage(classId, messageId);
        }
        await this.uploadFile(classId, upload.fileInfo);
    },

    cancelUpload(uploadId: string): void {
        const upload = useChatStore.getState().uploads.find(u => u.id === uploadId);
        if (upload?.abortController) {
            upload.abortController.abort();
        }
        useChatStore.getState().updateUpload(uploadId, { status: 'cancelled' });
        setTimeout(() => useChatStore.getState().removeUpload(uploadId), 1000);
    },

    clearCompleted(): void {
        const remaining = useChatStore.getState().uploads.filter(
            u => u.status === 'uploading' || u.status === 'pending'
        );
        useChatStore.getState().setUploads?.(remaining);
    },
};

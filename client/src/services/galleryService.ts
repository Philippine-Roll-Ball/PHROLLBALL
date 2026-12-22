import { apiClient } from "./apiClient";

export type GalleryImage = {
    id: string;
    imageUrl: string;
    uploadedBy?: string;
    uploadDate?: string;
    mimeType?: string;
};

export const getGalleryImages = async () => {
    const response = await apiClient.get("api/gallery/a");
    return response.data;
};

export const uploadGalleryImages = async (formData: FormData) => {
    // Let the browser set the multipart boundary automatically.
    const response = await apiClient.post("api/gallery/upload", formData);
    return response.data;
};

export const deleteGalleryImages = async (imageIds: string[]) => {
    const response = await apiClient.post("api/gallery/delete-bulk", imageIds);
    return response.data;
};

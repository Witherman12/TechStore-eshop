import type { CategoryDto, CategoryPayload } from '../types/catalog';
import axiosClient from './axiosClient';

export const categoryApi = {
  async getCategories(): Promise<CategoryDto[]> {
    const response = await axiosClient.get<CategoryDto[]>('/categories');
    return response.data;
  },

  async create(payload: CategoryPayload): Promise<CategoryDto> {
    const response = await axiosClient.post<CategoryDto>('/categories', payload);
    return response.data;
  },

  async update(id: string, payload: CategoryPayload): Promise<CategoryDto> {
    const response = await axiosClient.put<CategoryDto>(`/categories/${id}`, payload);
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await axiosClient.delete(`/categories/${id}`);
  },
};
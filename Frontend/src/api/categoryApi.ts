import type { CategoryDto } from '../types/catalog';
import axiosClient from './axiosClient';

export const categoryApi = {
  async getCategories(): Promise<CategoryDto[]> {
    const response = await axiosClient.get<CategoryDto[]>('/categories');
    return response.data;
  },
};
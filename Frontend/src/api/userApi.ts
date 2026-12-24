import axiosClient from './axiosClient';
import type { UserDataExportDto } from '../types/user';

export const userApi = {
  async exportMyData(): Promise<UserDataExportDto> {
    const response = await axiosClient.get<UserDataExportDto>('/users/me/export');
    return response.data;
  },

  async deleteMyAccount(): Promise<void> {
    await axiosClient.delete('/users/me');
  },
};
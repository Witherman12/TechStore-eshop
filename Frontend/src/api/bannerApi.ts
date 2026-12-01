import type { AdBannerDto } from '../types/catalog';
import axiosClient from './axiosClient';

export const bannerApi = {
  async getActiveBanners(): Promise<AdBannerDto[]> {
    const response = await axiosClient.get<AdBannerDto[]>('/banners/active');
    return response.data;
  },
};
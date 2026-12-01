import axiosClient from './axiosClient';
import type {
  PaginatedResponse,
  ProductDto,
  ProductQueryParams,
} from '../types/catalog';

export const productApi = {
  async getProducts(
    params: ProductQueryParams = {},
  ): Promise<PaginatedResponse<ProductDto>> {
    const cleanParams: Record<string, string | number> = {};

    if (params.search?.trim()) cleanParams.search = params.search.trim();
    if (params.categoryId) cleanParams.categoryId = params.categoryId;
    if (params.sortBy) cleanParams.sortBy = params.sortBy;
    if (params.page) cleanParams.page = params.page;
    if (params.pageSize) cleanParams.pageSize = params.pageSize;

    const response = await axiosClient.get<PaginatedResponse<ProductDto>>('/products', {
      params: cleanParams,
    });
    return response.data;
  },

  async getProductById(id: string): Promise<ProductDto> {
    const response = await axiosClient.get<ProductDto>(`/products/${id}`);
    return response.data;
  },
};
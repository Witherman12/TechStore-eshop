import axiosClient from './axiosClient';
import type {
  PaginatedResponse,
  ProductDto,
  ProductQueryParams,
  AdminProductDto,
  ProductPayload,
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

  async getAdminProducts(
    search?: string,
    includeDeleted = false
  ): Promise<AdminProductDto[]> {
    const params: Record<string, string | boolean> = { includeDeleted };
    if (search && search.trim().length > 0) {
      params.search = search.trim();
    }
    const response = await axiosClient.get<AdminProductDto[]>('/admin/products', {
      params,
    });
    return response.data;
  },

  async createProduct(payload: ProductPayload): Promise<AdminProductDto> {
    const response = await axiosClient.post<AdminProductDto>('/products', payload);
    return response.data;
  },

  async updateProduct(id: string, payload: ProductPayload): Promise<AdminProductDto> {
    const response = await axiosClient.put<AdminProductDto>(`/products/${id}`, payload);
    return response.data;
  },

  async softDeleteProduct(id: string): Promise<void> {
    await axiosClient.delete(`/products/${id}`);
  },

  async restoreProduct(id: string): Promise<AdminProductDto> {
    const response = await axiosClient.patch<AdminProductDto>(
      `/products/${id}/restore`
    );
    return response.data;
  },
};
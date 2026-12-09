export type ProductSortOption = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

export interface ProductDto {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  categoryId: string;
  categoryName: string;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductQueryParams {
  search?: string;
  categoryId?: string;
  sortBy?: ProductSortOption;
  page?: number;
  pageSize?: number;
}

export interface CategoryDto {
  id: string;
  name: string;
  description: string | null;
  productCount?: number;
}

export type AdSlotPosition = 'top' | 'sidebar';

export interface AdBannerDto {
  id: string;
  title: string;
  imageUrl: string | null;
  targetUrl: string | null;
  slotPosition: AdSlotPosition;
}

export interface CategoryPayload {
  name: string;
  description: string;
}

export interface AdminProductDto {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  categoryId: string;
  categoryName: string;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
}

export interface ProductPayload {
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string;
  categoryId: string;
}
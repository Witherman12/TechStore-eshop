import axiosClient from './axiosClient';
import type {
  AdminOrderDto,
  CreateOrderRequestDto,
  OrderResponseDto,
  OrderStatus,
  PaginatedAdminOrdersResponse,
  UpdateOrderStatusRequestDto,
} from '../types/order';

export const orderApi = {
  async createOrder(payload: CreateOrderRequestDto): Promise<OrderResponseDto> {
    const response = await axiosClient.post<OrderResponseDto>('/orders', payload);
    return response.data;
  },

  async getMyOrders(): Promise<OrderResponseDto[]> {
    const response = await axiosClient.get<OrderResponseDto[]>('/orders/my');
    return response.data;
  },

  async cancelOrder(id: string): Promise<OrderResponseDto> {
    const response = await axiosClient.put<OrderResponseDto>(`/orders/${id}/cancel`);
    return response.data;
  },

  async getAdminOrders(params?: {
    status?: OrderStatus;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedAdminOrdersResponse> {
    const response = await axiosClient.get<PaginatedAdminOrdersResponse>(
      '/admin/orders',
      {
        params: {
          ...(params?.status ? { status: params.status } : {}),
          page: params?.page ?? 1,
          pageSize: params?.pageSize ?? 10,
        },
      },
    );
    return response.data;
  },

  async updateOrderStatus(
    id: string,
    status: OrderStatus,
  ): Promise<AdminOrderDto> {
    const payload: UpdateOrderStatusRequestDto = { status };
    const response = await axiosClient.put<AdminOrderDto>(
      `/admin/orders/${id}/status`,
      payload,
    );
    return response.data;
  },
};
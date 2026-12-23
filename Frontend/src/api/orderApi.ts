import axiosClient from './axiosClient';
import type { CreateOrderRequestDto, OrderResponseDto } from '../types/order';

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
};
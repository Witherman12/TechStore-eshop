import axiosClient from './axiosClient';
import type { CreateOrderRequestDto, OrderResponseDto } from '../types/order';

export const orderApi = {
  async createOrder(payload: CreateOrderRequestDto): Promise<OrderResponseDto> {
    const response = await axiosClient.post<OrderResponseDto>('/orders', payload);
    return response.data;
  },
};
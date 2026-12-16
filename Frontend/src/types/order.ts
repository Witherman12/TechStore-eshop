export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  categoryName: string;
  quantity: number;
}

export interface CreateOrderItemRequestDto {
  productId: string;
  quantity: number;
}

export interface CreateOrderRequestDto {
  shippingAddress: string;
  phone: string;
  items: CreateOrderItemRequestDto[];
}

export interface OrderItemResponseDto {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderResponseDto {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  shippingAddress: string;
  phone: string;
  createdAt: string;
  items: OrderItemResponseDto[];
}
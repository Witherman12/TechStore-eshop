import type { OrderResponseDto } from './order';

export interface UserExportProfileDto {
  userId: string;
  username: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface UserDataExportDto {
  profile: UserExportProfileDto;
  orders: OrderResponseDto[];
  exportedAt: string;
}
export interface SessionUser {
  id: string;
  sub: string;
  email: string;
  name: string;
  picture: string;
  provider: string;
  verified: boolean;
  createdAt: number;
}

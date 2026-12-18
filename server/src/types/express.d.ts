export type UserRole = 'USER' | 'ADMIN';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  department: string | null;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export type UserRow = {
  id: number;
  fullName: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  role: { id: number; name: string };
  department: { id: number; name: string } | null;
};

export type UserOptions = {
  roles: { id: number; name: string }[];
  departments: { id: number; name: string }[];
};

// roles that must belong to a department (requisitions and approvals are per department)
export const NEEDS_DEPARTMENT = ["REQUESTOR", "DEPT_HEAD"];

// 12 characters, no look-alike letters (0/O, 1/l/I)
export function generatePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

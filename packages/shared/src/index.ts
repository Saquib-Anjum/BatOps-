export interface Overview {
  user: { id: string; name: string; email: string };
}
export interface ApiError {
  error: { code: string; message: string };
}

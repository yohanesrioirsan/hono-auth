export class AppError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 409,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export class AppError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404);
  }
}

export class InvalidAccountError extends AppError {
  constructor(message: string) {
    super(message, 400);
  }
}

export class InsufficientBalanceError extends AppError {
  constructor(message: string) {
    super(message, 422);
  }
}

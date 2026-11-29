import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { ZodError } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: any) {}

  transform(value: unknown) {
    try {
      return this.schema.parse(value);
    } catch (error: any) {
      if (error instanceof ZodError || error?.name === 'ZodError' || Array.isArray(error?.issues)) {
        const issues = error?.issues || error?.errors || [];
        throw new BadRequestException({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Error de validación en los datos enviados.',
            details: issues.map((e: any) => ({
              field: Array.isArray(e.path) ? e.path.join('.') : String(e.path ?? ''),
              message: e.message,
            })),
          },
        });
      }
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Error de validación en los datos enviados.',
        },
      });
    }
  }
}

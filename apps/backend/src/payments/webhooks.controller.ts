import { Controller, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { CulqiSignatureGuard } from './guards/culqi-signature.guard';
import { PagosService, type ResultadoWebhook } from './pagos.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly pagosService: PagosService) {}

  /**
   * Endpoint de recepción de Webhooks de Culqi (T-046).
   * Protegido exclusivamente por CulqiSignatureGuard (sin AuthGuard de usuario).
   * Procesa de forma idempotente y atómica eventos de cargo y reembolso.
   */
  @Post('culqi')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CulqiSignatureGuard)
  async recibirWebhookCulqi(@Body() payload: any): Promise<ResultadoWebhook> {
    return await this.pagosService.procesarWebhookCulqi(payload);
  }
}

import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { SystemCallback } from "../../common/decorators/system-callback.decorator";
import { JobHandlerRegistry } from "../../common/jobs/job-handler.registry";
import { JobCallbackDto } from "./job-callback.dto";

/**
 * JobCallbackController — receives jobs delivered by QStash.
 *
 * Documented exception to "tenantId only from the JWT": there is no user here,
 * so tenantId comes from the payload. That is safe only because the guard has
 * verified QStash's signature over the exact body this API published.
 *
 * Errors propagate as non-2xx on purpose, so QStash retries the job.
 */
@ApiExcludeController()
@Controller("internal/jobs")
export class JobCallbackController {
  constructor(private readonly registry: JobHandlerRegistry) {}

  @Post(":queue")
  @SystemCallback("qstash")
  @HttpCode(HttpStatus.OK)
  async deliver(
    @Param("queue") queue: string,
    @Body() dto: JobCallbackDto,
  ): Promise<{ processed: true }> {
    const { tenantId } = dto.payload;
    if (typeof tenantId !== "string" || !tenantId) {
      throw new BadRequestException("Job payload is missing tenantId.");
    }
    await this.registry.dispatch(queue, { name: dto.job, data: dto.payload });
    return { processed: true };
  }
}
